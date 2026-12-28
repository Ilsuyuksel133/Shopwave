import { beforeEach, afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { veritabaniKur, olarak, siparisVer, ALICI, ALICI_2, SATICI, SATICI_2 } from './veritabani.mjs'

let db
beforeEach(async () => { db = await veritabaniKur() })
afterEach(() => db.close())

const izinYok = /permission denied/
const kuralEngeli = /row-level security/

test('satıcı kendi ürününü değiştirir, başkasınınkini değiştiremez ve silemez', async () => {
  const guncelle = 'update urunler set fiyat = 1 where id = 1'
  assert.equal((await olarak(db, SATICI_2, guncelle)).affectedRows, 0)
  assert.equal((await olarak(db, SATICI_2, 'delete from urunler where id = 1')).affectedRows, 0)
  assert.equal((await olarak(db, SATICI, guncelle)).affectedRows, 1)
})

test('ürünü yalnızca satıcı, yalnızca kendi adına ekler', async () => {
  const ekle = `insert into urunler (satici_id, isim, fiyat, stok) values ($1, 'Test', 10, 1)`
  await assert.rejects(olarak(db, ALICI, ekle, [ALICI]), kuralEngeli)
  await assert.rejects(olarak(db, SATICI_2, ekle, [SATICI]), kuralEngeli)
  await assert.rejects(olarak(db, null, ekle, [SATICI]), izinYok)
  assert.equal((await olarak(db, SATICI, ekle, [SATICI])).affectedRows, 1)
})

test('alıcı yalnızca kendi siparişini görür', async () => {
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }])
  for (const tablo of ['siparisler', 'siparis_urunleri']) {
    assert.equal((await olarak(db, ALICI, `select * from ${tablo}`)).rows.length, 1)
    assert.equal((await olarak(db, ALICI_2, `select * from ${tablo}`)).rows.length, 0)
    await assert.rejects(olarak(db, null, `select * from ${tablo}`), izinYok)
  }
})

test('sipariş tablolarına doğrudan yazılamaz', async () => {
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }])
  for (const sql of [
    `insert into siparisler (alici_id, toplam_fiyat) values ('${ALICI}', 1)`,
    'update siparisler set toplam_fiyat = 1',
    'delete from siparisler',
    `insert into siparis_urunleri (siparis_id, urun_id, urun_ismi, adet, birim_fiyat) values (1, 1, 'x', 1, 1)`,
    'truncate siparisler cascade',
  ]) {
    await assert.rejects(olarak(db, ALICI, sql), izinYok, sql)
  }
})

test('giriş yapmayan sipariş veremez ama ürünleri görür', async () => {
  await assert.rejects(siparisVer(db, null, [{ urun_id: 1, adet: 1 }]), izinYok)
  assert.equal((await olarak(db, null, 'select * from urunler')).rows.length, 2)
})

test('kullanıcı rolünü sonradan değiştiremez, başkasının profilini göremez', async () => {
  await assert.rejects(olarak(db, ALICI, `update profiles set rol = 'satici'`), izinYok)
  assert.equal((await olarak(db, ALICI, 'select * from profiles')).rows.length, 1)
})

test('satıcı görseli yalnızca kendi klasörüne yükler', async () => {
  const yukle = `insert into storage.objects values ('urun-gorselleri', $1)`
  await assert.rejects(olarak(db, ALICI, yukle, [`${ALICI}/a.png`]), kuralEngeli)
  await assert.rejects(olarak(db, null, yukle, ['a.png']), kuralEngeli)
  await assert.rejects(olarak(db, SATICI, yukle, [`${SATICI_2}/a.png`]), kuralEngeli)
  assert.equal((await olarak(db, SATICI, yukle, [`${SATICI}/a.png`])).affectedRows, 1)
})
