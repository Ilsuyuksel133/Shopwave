import { beforeEach, afterEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { gercekVeritabaniKur, ALICI, ALICI_2 } from './veritabani.mjs'

const adres = process.env.TEST_DATABASE_URL

describe('aynı anda gelen siparişler', { skip: !adres && 'TEST_DATABASE_URL tanımlı değil' }, () => {
  let ortam
  beforeEach(async () => { ortam = await gercekVeritabaniKur(adres) })
  afterEach(() => ortam.kapat())

  const sayi = async (sql) => Number((await ortam.db.query(sql)).rows[0].n)

  async function siparis(baglanti, urunId, istek = randomUUID()) {
    const { rows } = await baglanti.query('select siparis_olustur($1::jsonb, $2) as sonuc',
      [JSON.stringify([{ urun_id: urunId, adet: 1 }]), istek])
    return rows[0].sonuc
  }

  // Bağlantı gerçekten bir kilitte bekleyene kadar bekler; test şansa kalmaz.
  async function kilitteBekliyor(baglanti) {
    for (let i = 0; i < 200; i++) {
      const { rows } = await ortam.db.query(
        'select wait_event_type from pg_stat_activity where pid = $1', [baglanti.processID])
      if (rows[0].wait_event_type === 'Lock') return
      await new Promise((r) => setTimeout(r, 25))
    }
    assert.fail('ikinci sipariş birinciyi beklemedi')
  }

  // İlk sipariş verilmiş ama işlemi henüz bitmemişken ikincisini başlatır.
  async function ikisiniBaslat(ilkAlici, ikinciAlici, istekler = []) {
    const ilk = await ortam.baglan(ilkAlici)
    const ikinci = await ortam.baglan(ikinciAlici)
    await ilk.query('begin')
    const ilkSonuc = await siparis(ilk, 2, istekler[0])
    const ikinciSonuc = siparis(ikinci, 2, istekler[1]).then(
      (deger) => ({ deger }), (hata) => ({ hata }))
    await kilitteBekliyor(ikinci)
    return { ilk, ilkSonuc, ikinciSonuc }
  }

  test('son ürünü iki alıcı isterse yalnızca biri alır', async () => {
    const { ilk, ikinciSonuc } = await ikisiniBaslat(ALICI, ALICI_2)
    await ilk.query('commit')
    assert.match((await ikinciSonuc).hata.message, /yeterli stok yok \(kalan: 0\)/)
    assert.equal(await sayi('select count(*) as n from siparisler'), 1)
    assert.equal(await sayi('select stok as n from urunler where id = 2'), 0)
  })

  test('ilk sipariş iptal olursa bekleyen alıcı ürünü alır', async () => {
    const { ilk, ikinciSonuc } = await ikisiniBaslat(ALICI, ALICI_2)
    await ilk.query('rollback')
    assert.equal((await ikinciSonuc).deger.toplam_fiyat, 49.9)
    assert.equal(await sayi('select count(*) as n from siparisler'), 1)
  })

  test('aynı istek aynı anda iki kez gelirse tek sipariş oluşur', async () => {
    const istek = randomUUID()
    const { ilk, ilkSonuc, ikinciSonuc } = await ikisiniBaslat(ALICI, ALICI, [istek, istek])
    await ilk.query('commit')
    assert.deepEqual((await ikinciSonuc).deger, ilkSonuc)
    assert.equal(await sayi('select count(*) as n from siparisler'), 1)
    assert.equal(await sayi('select stok as n from urunler where id = 2'), 0)
  })

  test('aynı anda iki iptal gelirse stok bir kez geri eklenir', async () => {
    const [a, b] = [await ortam.baglan(ALICI), await ortam.baglan(ALICI)]
    await siparis(a, 2)
    const iptal = (baglanti) => baglanti.query(`select siparis_durumu_degistir(1, 'iptal')`)
    await a.query('begin')
    await iptal(a)
    const ikinci = iptal(b).then(() => null, (hata) => hata)
    await kilitteBekliyor(b)
    await a.query('commit')
    assert.match((await ikinci).message, /uygun değil/)
    assert.equal(await sayi('select stok as n from urunler where id = 2'), 1)
  })

  test('5 ürün için aynı anda 12 sipariş gelirse tam 5 tanesi kabul edilir', async () => {
    const baglantilar = await Promise.all(Array.from({ length: 12 }, () => ortam.baglan(ALICI)))
    const sonuclar = await Promise.allSettled(baglantilar.map((b) => siparis(b, 1)))
    assert.equal(sonuclar.filter((s) => s.status === 'fulfilled').length, 5)
    for (const s of sonuclar.filter((s) => s.status === 'rejected')) {
      assert.match(s.reason.message, /yeterli stok yok/)
    }
    assert.equal(await sayi('select stok as n from urunler where id = 1'), 0)
    assert.equal(await sayi('select count(*) as n from siparis_urunleri'), 5)
  })
})
