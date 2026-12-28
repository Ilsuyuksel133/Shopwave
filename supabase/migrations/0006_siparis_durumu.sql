-- Satıcı kendisine gelen siparişleri görür ve ilerletir, alıcı iptal edebilir.
--
-- Bir siparişte birden çok satıcının ürünü olabilir. Bu yüzden durum siparişin
-- tamamında değil, her ürün satırında tutulur: satıcılar birbirini etkilemez.

alter table public.siparis_urunleri
  add column satici_id uuid references public.profiles (id) on delete set null,
  add column durum text not null default 'beklemede'
    check (durum in ('beklemede', 'onaylandi', 'kargoda', 'teslim edildi', 'iptal')),
  add column olusturma_tarihi timestamp not null default now();

-- Eski siparişlerin satıcısı, durumu ve tarihi satırlara taşınır.
update public.siparis_urunleri k
set satici_id = (select u.satici_id from public.urunler u where u.id = k.urun_id),
    durum = s.durum,
    olusturma_tarihi = s.olusturma_tarihi
from public.siparisler s
where s.id = k.siparis_id;

alter table public.siparisler drop column durum;

create index siparis_urunleri_satici_id_idx on public.siparis_urunleri (satici_id);

-- Satıcı yalnızca kendi sattığı satırları görür; siparişin toplamını ve başka
-- satıcıların ürünlerini görmez.
create policy "satici kendi satislarini gorur" on public.siparis_urunleri
  for select to authenticated
  using (satici_id = (select auth.uid()));

-- 0005'ten tek farkı: satıra satıcıyı da yazar.
create or replace function public.siparis_olustur(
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
    select u.isim, u.fiyat, u.stok, u.satici_id into v_urun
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

    insert into public.siparis_urunleri
      (siparis_id, urun_id, satici_id, urun_ismi, adet, birim_fiyat)
    values
      (v_siparis_id, v_kalem.urun_id, v_urun.satici_id, v_urun.isim, v_kalem.adet, v_urun.fiyat);

    v_toplam := v_toplam + v_urun.fiyat * v_kalem.adet;
  end loop;

  update public.siparisler set toplam_fiyat = v_toplam where id = v_siparis_id;

  return jsonb_build_object('siparis_id', v_siparis_id, 'toplam_fiyat', v_toplam);
end;
$$;

-- Durumu değiştirmenin tek yolu. İzin verilen geçişler:
--   satıcı:          beklemede -> onaylandi -> kargoda -> teslim edildi
--   satıcı ve alıcı: beklemede -> iptal  (stok geri eklenir)
create function public.siparis_durumu_degistir(p_kalem_id bigint, p_yeni_durum text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kullanici uuid := auth.uid();
  v_kalem     record;
begin
  -- Satır kilitlenir: iki iptal aynı anda gelirse ikincisi bekler, satırı
  -- "iptal" olarak görür ve stok ikinci kez eklenmez.
  select k.urun_id, k.satici_id, k.adet, k.durum into v_kalem
  from public.siparis_urunleri k
  join public.siparisler s on s.id = k.siparis_id
  where k.id = p_kalem_id
    and (k.satici_id = v_kullanici or s.alici_id = v_kullanici)
  for update of k;

  if not found then
    raise exception 'Sipariş bulunamadı.';
  end if;

  if v_kalem.durum = 'beklemede' and p_yeni_durum = 'iptal' then
    update public.urunler set stok = stok + v_kalem.adet where id = v_kalem.urun_id;
  elsif v_kalem.satici_id = v_kullanici and (v_kalem.durum, p_yeni_durum) in (
    ('beklemede', 'onaylandi'),
    ('onaylandi', 'kargoda'),
    ('kargoda', 'teslim edildi')
  ) then
    null; -- geçerli geçiş, ek işlem gerekmiyor
  else
    raise exception 'Siparişin durumu bu işleme uygun değil. Sayfayı yenileyip tekrar bak.';
  end if;

  update public.siparis_urunleri set durum = p_yeni_durum where id = p_kalem_id;
end;
$$;

revoke execute on function public.siparis_durumu_degistir(bigint, text) from public, anon;
grant execute on function public.siparis_durumu_degistir(bigint, text) to authenticated;
