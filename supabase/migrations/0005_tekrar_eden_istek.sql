-- Aynı siparişin iki kez oluşmasını önler (idempotency).
--
-- Sorun: sipariş kaydedilir ama yanıt gelmeden bağlantı koparsa kullanıcı
-- siparişin geçmediğini sanıp tekrar basar ve ikinci bir sipariş oluşur.
-- Çözüm: tarayıcı her sipariş denemesine bir istek_id verir ve tekrar denerken
-- aynısını yollar. Aynı istek_id ikinci kez gelirse ilk siparişin sonucu döner.

alter table public.siparisler
  add column istek_id uuid not null default gen_random_uuid(),
  add constraint siparisler_istek_tek unique (alici_id, istek_id);

-- Bu benzersizlik kuralının indeksi alici_id aramalarını da karşılıyor.
drop index public.siparisler_alici_id_idx;

-- Fonksiyonun 0004'ten farkı p_istek_id parametresi ve siparişin eklendiği bölüm.
drop function public.siparis_olustur(jsonb);

create function public.siparis_olustur(
  p_urunler  jsonb,
  p_istek_id uuid default gen_random_uuid()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alici      uuid := auth.uid();
  v_siparis_id bigint;
  v_toplam     numeric(14, 2) := 0;
  v_kalem      record;
  v_urun       record;
begin
  if v_alici is null then
    raise exception 'Sipariş vermek için giriş yapmalısın.';
  end if;

  if jsonb_typeof(p_urunler) is distinct from 'array'
     or jsonb_array_length(p_urunler) = 0 then
    raise exception 'Sepetin boş.';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_urunler) as k(urun_id bigint, adet integer)
    where k.urun_id is null or k.adet is null or k.adet < 1
  ) then
    raise exception 'Sepette geçersiz bir ürün veya adet var.';
  end if;

  -- Aynı istek o anda başka bir bağlantıda işleniyorsa bu satır onun bitmesini
  -- bekler. O sipariş kaydedildiyse yenisi eklenmez ve v_siparis_id boş kalır.
  insert into public.siparisler (alici_id, toplam_fiyat, istek_id)
  values (v_alici, 0, p_istek_id)
  on conflict (alici_id, istek_id) do nothing
  returning id into v_siparis_id;

  if v_siparis_id is null then
    select s.id, s.toplam_fiyat into v_siparis_id, v_toplam
    from public.siparisler s
    where s.alici_id = v_alici and s.istek_id = p_istek_id;

    return jsonb_build_object('siparis_id', v_siparis_id, 'toplam_fiyat', v_toplam);
  end if;

  -- Aynı ürün iki kez gelirse adetleri toplanır. Ürünler hep id sırasıyla
  -- kilitlenir; böylece iki sipariş birbirini karşılıklı bekleyip kilitlenmez.
  for v_kalem in
    select k.urun_id, sum(k.adet) as adet
    from jsonb_to_recordset(p_urunler) as k(urun_id bigint, adet integer)
    group by k.urun_id
    order by k.urun_id
  loop
    -- "for update" satırı işlem bitene kadar kilitler: son ürünü aynı anda
    -- isteyen ikinci alıcı bekler ve güncel stoğu görür.
    select u.isim, u.fiyat, u.stok into v_urun
    from public.urunler u
    where u.id = v_kalem.urun_id
    for update;

    if not found then
      raise exception 'Sepetindeki bir ürün artık satışta değil.';
    end if;

    if v_urun.stok < v_kalem.adet then
      raise exception '"%" için yeterli stok yok (kalan: %).', v_urun.isim, v_urun.stok;
    end if;

    update public.urunler
    set stok = stok - v_kalem.adet
    where id = v_kalem.urun_id;

    insert into public.siparis_urunleri (siparis_id, urun_id, urun_ismi, adet, birim_fiyat)
    values (v_siparis_id, v_kalem.urun_id, v_urun.isim, v_kalem.adet, v_urun.fiyat);

    v_toplam := v_toplam + v_urun.fiyat * v_kalem.adet;
  end loop;

  update public.siparisler set toplam_fiyat = v_toplam where id = v_siparis_id;

  return jsonb_build_object('siparis_id', v_siparis_id, 'toplam_fiyat', v_toplam);
end;
$$;

revoke execute on function public.siparis_olustur(jsonb, uuid) from public, anon;
grant execute on function public.siparis_olustur(jsonb, uuid) to authenticated;
