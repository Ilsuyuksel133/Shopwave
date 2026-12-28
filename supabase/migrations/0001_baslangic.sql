-- Projenin ilk hali (Nisan 2026). Tablolar o zaman Supabase panelinden
-- oluşturulmuştu; bu dosya o yapıyı belgeler. Bu haliyle Row Level Security
-- kapalıdır: güvenli hale getiren adımlar 0002, 0003 ve 0004'tedir.

create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  isim             text,
  rol              text check (rol in ('alici', 'satici')),
  olusturma_tarihi timestamp default now()
);

create table public.kategoriler (
  id   serial primary key,
  isim text not null
);

create table public.urunler (
  id               serial primary key,
  satici_id        uuid references public.profiles (id) on delete cascade,
  kategori_id      integer references public.kategoriler (id),
  isim             text not null,
  aciklama         text,
  fiyat            numeric(10, 2) not null,
  gorsel_url       text,
  stok             integer default 0,
  olusturma_tarihi timestamp default now(),
  kategori         text
);

create table public.siparisler (
  id               serial primary key,
  alici_id         uuid references public.profiles (id) on delete cascade,
  toplam_fiyat     numeric(10, 2) not null,
  durum            text default 'beklemede'
                   check (durum in ('beklemede', 'onaylandi', 'kargoda', 'teslim edildi')),
  olusturma_tarihi timestamp default now()
);

create table public.siparis_urunleri (
  id          serial primary key,
  siparis_id  integer references public.siparisler (id) on delete cascade,
  urun_id     integer references public.urunler (id),
  adet        integer not null,
  birim_fiyat numeric(10, 2) not null
);

insert into storage.buckets (id, name, public)
values ('urun-gorselleri', 'urun-gorselleri', true);

create policy "Herkes gorebilir uhh1yv_0" on storage.objects
  for select using (true);
create policy "Herkes yukleyebilir uhh1yv_0" on storage.objects
  for insert with check (true);
