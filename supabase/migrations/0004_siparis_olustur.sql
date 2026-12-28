-- Siparişi tek veritabanı işleminde (transaction) oluşturur.
--
-- Girdi:  [{"urun_id": 1, "adet": 2}, ...]   (fiyat bilerek yok)
-- Çıktı:  {"siparis_id": 10, "toplam_fiyat": 250.00}
--
-- Fonksiyon tek bir işlem içinde çalışır. Herhangi bir "raise exception"
-- o ana kadarki bütün değişiklikleri geri alır: ya hepsi olur ya hiçbiri.
--
-- security definer: tablolara yazma izni kullanıcıda değil, bu fonksiyonda.
create function public.siparis_olustur(p_urunler jsonb)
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

  insert into public.siparisler (alici_id, toplam_fiyat)
  values (v_alici, 0)
  returning id into v_siparis_id;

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

revoke execute on function public.siparis_olustur(jsonb) from public, anon;
grant execute on function public.siparis_olustur(jsonb) to authenticated;
