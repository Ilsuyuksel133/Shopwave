-- Hatalı verinin tabloya hiç girememesi için kurallar. Mevcut kayıtlar korunur.

alter table public.profiles
  alter column isim set default '',
  alter column isim set not null,
  alter column rol set default 'alici',
  alter column rol set not null;

alter table public.urunler
  alter column satici_id set not null,
  alter column stok set not null,
  add constraint urunler_isim_dolu check (length(trim(isim)) > 0),
  add constraint urunler_fiyat_pozitif check (fiyat > 0 and fiyat <> 'NaN'),
  add constraint urunler_stok_eksi_olamaz check (stok >= 0);

alter table public.siparisler
  alter column alici_id set not null,
  alter column durum set not null,
  alter column olusturma_tarihi set not null,
  alter column toplam_fiyat type numeric(14, 2),
  add constraint siparisler_toplam_eksi_olamaz check (toplam_fiyat >= 0);

-- Ürün adı da fiyat gibi sipariş anındaki haliyle saklanır: satıcı ürünü
-- sonradan değiştirse de silse de eski siparişin kaydı bozulmaz.
alter table public.siparis_urunleri add column urun_ismi text;

update public.siparis_urunleri k
set urun_ismi = coalesce((select u.isim from public.urunler u where u.id = k.urun_id), 'Silinmiş ürün');

alter table public.siparis_urunleri
  alter column siparis_id set not null,
  alter column urun_ismi set not null,
  add constraint siparis_urunleri_adet_pozitif check (adet > 0),
  add constraint siparis_urunleri_fiyat_pozitif check (birim_fiyat > 0),
  drop constraint siparis_urunleri_urun_id_fkey,
  add constraint siparis_urunleri_urun_id_fkey
    foreign key (urun_id) references public.urunler (id) on delete set null;

create index urunler_satici_id_idx on public.urunler (satici_id);
create index siparisler_alici_id_idx on public.siparisler (alici_id);
create index siparis_urunleri_siparis_id_idx on public.siparis_urunleri (siparis_id);
create index siparis_urunleri_urun_id_idx on public.siparis_urunleri (urun_id);

-- Yeni kullanıcı kaydolunca profilini tarayıcı değil, veritabanı oluşturur.
create function public.profil_olustur()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, isim, rol)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'isim', ''),
    case when new.raw_user_meta_data ->> 'rol' = 'satici' then 'satici' else 'alici' end
  );
  return new;
end;
$$;

revoke execute on function public.profil_olustur() from public, anon, authenticated;

create trigger yeni_kullanici_profili
  after insert on auth.users
  for each row execute function public.profil_olustur();
