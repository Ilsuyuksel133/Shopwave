import { beforeEach, afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { veritabaniKur, olarak, siparisVer, ALICI, ALICI_2, SATICI, SATICI_2 } from './veritabani.mjs'

let db
beforeEach(async () => {
  db = await veritabaniKur()
  // id 3 başka bir satıcının. Siparişin satırları: 1 = Kulaklık x2 (SATICI), 2 = Lamba x1 (SATICI_2)
  await db.query(`insert into urunler (satici_id, isim, fiyat, stok) values ($1, 'Lamba', 30, 4)`, [SATICI_2])
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 2 }, { urun_id: 3, adet: 1 }])
})
afterEach(() => db.close())

const degistir = (kim, kalem, durum) =>
  olarak(db, kim, 'select siparis_durumu_degistir($1, $2)', [kalem, durum])
const durum = async (kalem) =>
  (await db.query('select durum from siparis_urunleri where id = $1', [kalem])).rows[0].durum
const stok = async (urun) =>
  (await db.query('select stok from urunler where id = $1', [urun])).rows[0].stok

test('satıcı siparişi sırayla ilerletir, öteki satıcının satırı değişmez', async () => {
  for (const yeni of ['onaylandi', 'kargoda', 'teslim edildi']) {
    await degistir(SATICI, 1, yeni)
    assert.equal(await durum(1), yeni)
  }
  assert.equal(await durum(2), 'beklemede')
  assert.equal(await stok(1), 3)
})

test('adım atlanamaz ve geri dönülemez', async () => {
  for (const yeni of ['kargoda', 'teslim edildi', 'beklemede', 'uydurma', null]) {
    await assert.rejects(degistir(SATICI, 1, yeni), /uygun değil/)
  }
  await degistir(SATICI, 1, 'onaylandi')
  await assert.rejects(degistir(SATICI, 1, 'beklemede'), /uygun değil/)
  assert.equal(await durum(1), 'onaylandi')
})

test('satıcı yalnızca kendi satışlarını görür ve değiştirir', async () => {
  const { rows } = await olarak(db, SATICI, 'select urun_ismi from siparis_urunleri')
  assert.deepEqual(rows, [{ urun_ismi: 'Kulaklık' }])
  assert.equal((await olarak(db, SATICI, 'select * from siparisler')).rows.length, 0)
  await assert.rejects(degistir(SATICI, 2, 'onaylandi'), /bulunamadı/)
  await assert.rejects(olarak(db, SATICI, `update siparis_urunleri set durum = 'kargoda'`), /permission denied/)
})

test('alıcı bekleyen siparişi iptal eder, stok bir kez geri eklenir', async () => {
  await degistir(ALICI, 1, 'iptal')
  assert.equal(await durum(1), 'iptal')
  assert.equal(await stok(1), 5)
  await assert.rejects(degistir(ALICI, 1, 'iptal'), /uygun değil/)
  await assert.rejects(degistir(SATICI, 1, 'onaylandi'), /uygun değil/)
  assert.equal(await stok(1), 5)
})

test('onaylanmış sipariş iptal edilemez', async () => {
  await degistir(SATICI, 1, 'onaylandi')
  await assert.rejects(degistir(ALICI, 1, 'iptal'), /uygun değil/)
  await assert.rejects(degistir(SATICI, 1, 'iptal'), /uygun değil/)
  assert.equal(await stok(1), 3)
})

test('alıcı siparişi onaylayamaz, yabancı ve ziyaretçi hiçbir şey yapamaz', async () => {
  await assert.rejects(degistir(ALICI, 1, 'onaylandi'), /uygun değil/)
  await assert.rejects(degistir(ALICI_2, 1, 'iptal'), /bulunamadı/)
  await assert.rejects(degistir(null, 1, 'iptal'), /permission denied/)
  assert.equal(await durum(1), 'beklemede')
})

test('ürünü silinmiş sipariş de iptal edilebilir', async () => {
  await db.query('delete from urunler where id = 1')
  await degistir(SATICI, 1, 'iptal')
  assert.equal(await durum(1), 'iptal')
})
