-- İki katman var:
--   grant  -> bir rol tabloda hangi işlemi yapabilir?
--   policy -> o işlemi hangi satırlarda yapabilir? (Row Level Security)

alter table public.profiles         enable row level security;
alter table public.kategoriler      enable row level security;
alter table public.urunler          enable row level security;
alter table public.siparisler       enable row level security;
alter table public.siparis_urunleri enable row level security;

-- Önce her şeyi kapat, sonra yalnızca gerekeni aç.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Profil: kullanıcı kendi profilini görür, yalnızca adını değiştirebilir.
grant select, update (isim) on public.profiles to authenticated;

create policy "kendi profilini gorur" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "kendi profilini gunceller" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Kategori: herkes okur, siteden kimse değiştiremez.
grant select on public.kategoriler to anon, authenticated;

create policy "kategorileri herkes gorur" on public.kategoriler
  for select to anon, authenticated
  using (true);

-- Ürün: herkes görür, yalnızca sahibi olan satıcı değiştirir.
-- satici_id güncellenebilir sütunlar arasında yok: ürün başkasına aktarılamaz.
grant select on public.urunler to anon, authenticated;
grant insert (satici_id, isim, aciklama, fiyat, stok, kategori, gorsel_url),
      update (isim, aciklama, fiyat, stok, kategori, gorsel_url),
      delete
  on public.urunler to authenticated;
grant usage on sequence public.urunler_id_seq to authenticated; -- yeni ürünün id'si

create policy "urunleri herkes gorur" on public.urunler
  for select to anon, authenticated
  using (true);

create policy "satici kendi adina urun ekler" on public.urunler
  for insert to authenticated
  with check (
    satici_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.rol = 'satici'
    )
  );

create policy "satici kendi urununu gunceller" on public.urunler
  for update to authenticated
  using (satici_id = (select auth.uid()))
  with check (satici_id = (select auth.uid()));

create policy "satici kendi urununu siler" on public.urunler
  for delete to authenticated
  using (satici_id = (select auth.uid()));

-- Sipariş: alıcı yalnızca kendi siparişini OKUR. Yazma izni hiç verilmiyor;
-- sipariş eklemenin tek yolu 0004'teki siparis_olustur fonksiyonu.
grant select on public.siparisler, public.siparis_urunleri to authenticated;

create policy "alici kendi siparisini gorur" on public.siparisler
  for select to authenticated
  using (alici_id = (select auth.uid()));

create policy "alici kendi siparisinin urunlerini gorur" on public.siparis_urunleri
  for select to authenticated
  using (
    exists (
      select 1 from public.siparisler s
      where s.id = siparis_id and s.alici_id = (select auth.uid())
    )
  );

-- Ürün görselleri: adresi bilen herkes görür, satıcı yalnızca kendi klasörüne
-- yükler. Eski kurallar giriş yapmayanların da dosya yüklemesine izin veriyordu.
drop policy "Herkes gorebilir uhh1yv_0" on storage.objects;
drop policy "Herkes yukleyebilir uhh1yv_0" on storage.objects;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
where id = 'urun-gorselleri';

create policy "satici kendi klasorune gorsel yukler" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'urun-gorselleri'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.rol = 'satici'
    )
  );
