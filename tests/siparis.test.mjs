import { beforeEach, afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { veritabaniKur, siparisVer, ALICI, ALICI_2 } from './veritabani.mjs'

let db
beforeEach(async () => { db = await veritabaniKur() })
afterEach(() => db.close())

const sayi = async (sql) => Number((await db.query(sql)).rows[0].n)
const stok = (id) => sayi(`select stok as n from urunler where id = ${id}`)

async function hicbirSeyDegismedi() {
  assert.equal(await sayi('select count(*) as n from siparisler'), 0)
  assert.equal(await sayi('select count(*) as n from siparis_urunleri'), 0)
  assert.equal(await stok(1), 5)
  assert.equal(await stok(2), 1)
}

test('sipariş, ürünleri ve stok düşümü birlikte kaydedilir', async () => {
  const sonuc = await siparisVer(db, ALICI, [{ urun_id: 1, adet: 2 }, { urun_id: 2, adet: 1 }])
  assert.equal(sonuc.toplam_fiyat, 249.9)
  assert.equal(await sayi('select toplam_fiyat as n from siparisler'), 249.9)
  assert.equal(await sayi('select sum(adet * birim_fiyat) as n from siparis_urunleri'), 249.9)
  assert.equal(await stok(1), 3)
  assert.equal(await stok(2), 0)
})

test('tarayıcıda fiyat değiştirilse bile veritabanındaki fiyat kaydedilir', async () => {
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1, fiyat: 1, birim_fiyat: 1, toplam_fiyat: 1 }])
  assert.equal(await sayi('select toplam_fiyat as n from siparisler'), 100)
  assert.equal(await sayi('select birim_fiyat as n from siparis_urunleri'), 100)
})

test('ikinci üründe stok yetersizse birinci ürün dahil hiçbir şey kaydedilmez', async () => {
  await assert.rejects(
    siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }, { urun_id: 2, adet: 2 }]), /yeterli stok yok/)
  await hicbirSeyDegismedi()
})

test('aynı ürünü iki satıra bölmek stok kontrolünü aşamaz', async () => {
  await assert.rejects(
    siparisVer(db, ALICI, [{ urun_id: 1, adet: 3 }, { urun_id: 1, adet: 3 }]), /yeterli stok yok/)
  await hicbirSeyDegismedi()
})

test('olmayan ürün siparişin tamamını iptal eder', async () => {
  await assert.rejects(
    siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }, { urun_id: 999, adet: 1 }]), /artık satışta değil/)
  await hicbirSeyDegismedi()
})

test('boş sepet ve geçersiz adet reddedilir', async () => {
  for (const sepet of [[], null, {}, [{ urun_id: 1, adet: 0 }], [{ urun_id: 1, adet: -5 }], [{ urun_id: 1 }]]) {
    await assert.rejects(siparisVer(db, ALICI, sepet), /Sepet/)
  }
  await hicbirSeyDegismedi()
})

test('ürün sonradan silinse de sipariş geçmişi korunur', async () => {
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }])
  await db.query('delete from urunler where id = 1')
  const { rows } = await db.query('select urun_id, urun_ismi, birim_fiyat from siparis_urunleri')
  assert.deepEqual(rows, [{ urun_id: null, urun_ismi: 'Kulaklık', birim_fiyat: '100.00' }])
})

test('aynı istek tekrar gönderilirse ikinci sipariş oluşmaz', async () => {
  const istek = randomUUID()
  const ilk = await siparisVer(db, ALICI, [{ urun_id: 1, adet: 2 }], istek)
  const tekrar = await siparisVer(db, ALICI, [{ urun_id: 1, adet: 2 }], istek)
  assert.deepEqual(tekrar, ilk)
  assert.equal(await sayi('select count(*) as n from siparisler'), 1)
  assert.equal(await stok(1), 3)
})

test('farklı istekler ve farklı alıcılar ayrı sipariş oluşturur', async () => {
  const istek = randomUUID()
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }], istek)
  await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }])
  await siparisVer(db, ALICI_2, [{ urun_id: 1, adet: 1 }], istek)
  assert.equal(await sayi('select count(*) as n from siparisler'), 3)
  assert.equal(await stok(1), 2)
})

test('reddedilen istek, stok gelince aynı numarayla başarılı olabilir', async () => {
  const istek = randomUUID()
  await assert.rejects(siparisVer(db, ALICI, [{ urun_id: 2, adet: 2 }], istek), /yeterli stok yok/)
  await db.query('update urunler set stok = 2 where id = 2')
  await siparisVer(db, ALICI, [{ urun_id: 2, adet: 2 }], istek)
  assert.equal(await stok(2), 0)
})
