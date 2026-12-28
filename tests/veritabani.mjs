import { randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'

const klasor = new URL('../supabase/migrations/', import.meta.url)

// Supabase'in hazır getirdiği parçaların küçük bir taklidi. Supabase'deki gibi
// anon ve authenticated yeni tablolarda her izne sahip başlar; böylece
// 0002'deki "revoke" satırları da gerçekten sınanır.
const supabaseTaklidi = `
  do $$ begin
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
  exception when duplicate_object then null; -- roller sunucuda önceki testten kalmış
  end $$;
  create schema auth;
  create schema storage;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;

  create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`

export const ALICI = '00000000-0000-0000-0000-00000000000a'
export const ALICI_2 = '00000000-0000-0000-0000-00000000000b'
export const SATICI = '00000000-0000-0000-0000-00000000000c'
export const SATICI_2 = '00000000-0000-0000-0000-00000000000d'

// ilkHaldeyken: 0001'den sonra, güncellemelerden önce çalışır (eski veri eklemek için).
export async function semayiKur(ilkHaldeyken, db = new PGlite()) {
  await db.exec(supabaseTaklidi)
  const [ilk, ...sonrakiler] = (await readdir(klasor)).filter((d) => d.endsWith('.sql')).sort()
  const calistir = async (dosya) => db.exec(await readFile(new URL(dosya, klasor), 'utf8'))
  await calistir(ilk)
  await ilkHaldeyken?.(db)
  for (const dosya of sonrakiler) await calistir(dosya)
  return db
}

export async function veritabaniKur(bos) {
  const db = await semayiKur(undefined, bos)
  for (const [id, rol] of [[ALICI, 'alici'], [ALICI_2, 'alici'], [SATICI, 'satici'], [SATICI_2, 'satici']]) {
    await db.query('insert into auth.users values ($1, $2)', [id, { isim: rol, rol }])
  }
  // id 1: Kulaklık 100 TL, 5 adet  |  id 2: Kitap 49.90 TL, 1 adet
  await db.query(
    `insert into urunler (satici_id, isim, fiyat, stok)
     values ($1, 'Kulaklık', 100, 5), ($1, 'Kitap', 49.90, 1)`, [SATICI])
  return db
}

// Sorguyu, Supabase'in yaptığı gibi verilen kullanıcının yetkileriyle çalıştırır.
export function olarak(db, kullanici, sql, parametreler = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [kullanici ?? ''])
    await tx.exec(`set local role ${kullanici ? 'authenticated' : 'anon'}`)
    return tx.query(sql, parametreler)
  })
}

export async function siparisVer(db, kullanici, urunler, istekId = randomUUID()) {
  const { rows } = await olarak(db, kullanici,
    'select siparis_olustur($1::jsonb, $2) as sonuc', [JSON.stringify(urunler), istekId])
  return rows[0].sonuc
}

// PGlite tek bağlantılıdır. Aynı anda gelen siparişleri denemek için gerçek bir
// PostgreSQL sunucusunda geçici bir veritabanı açılır ve sonunda silinir.
export async function gercekVeritabaniKur(adres) {
  const yonetici = new pg.Client({ connectionString: adres })
  await yonetici.connect()
  const ad = `shopwave_test_${randomUUID().replaceAll('-', '')}`
  await yonetici.query(`create database ${ad}`)

  const testAdresi = new URL(adres)
  testAdresi.pathname = `/${ad}`
  const baglantilar = []
  async function baglan(kullanici) {
    const baglanti = new pg.Client({ connectionString: testAdresi.href })
    await baglanti.connect()
    baglantilar.push(baglanti)
    if (kullanici) {
      await baglanti.query(`select set_config('request.jwt.claim.sub', $1, false)`, [kullanici])
      await baglanti.query('set role authenticated')
    }
    return baglanti
  }
  async function kapat() {
    await Promise.all(baglantilar.map((b) => b.end()))
    await yonetici.query(`drop database ${ad} with (force)`)
    await yonetici.end()
  }

  try {
    const db = await baglan()
    await veritabaniKur({ exec: (sql) => db.query(sql), query: (...a) => db.query(...a) })
    return { db, baglan, kapat }
  } catch (hata) {
    await kapat()
    throw hata
  }
}
