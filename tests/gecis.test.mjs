import { test } from 'node:test'
import assert from 'node:assert/strict'
import { semayiKur, olarak, siparisVer, ALICI, SATICI } from './veritabani.mjs'

test('ilk sürümün verileri güncellemeden sonra korunur ve kullanılabilir', async () => {
  const db = await semayiKur(async (eski) => {
    await eski.exec(`
      insert into auth.users values ('${ALICI}'), ('${SATICI}');
      insert into profiles (id, isim, rol) values ('${ALICI}', 'A', 'alici'), ('${SATICI}', 'S', 'satici');
      insert into urunler (satici_id, isim, fiyat, stok) values ('${SATICI}', 'Eski ürün', 75.50, 3);
      insert into siparisler (alici_id, toplam_fiyat) values ('${ALICI}', 151);
      insert into siparis_urunleri (siparis_id, urun_id, adet, birim_fiyat) values (1, 1, 2, 75.50);
    `)
  })

  const { rows } = await olarak(db, ALICI, `
    select s.toplam_fiyat, k.urun_ismi, k.adet, k.birim_fiyat
    from siparisler s join siparis_urunleri k on k.siparis_id = s.id`)
  assert.deepEqual(rows, [{ toplam_fiyat: '151.00', urun_ismi: 'Eski ürün', adet: 2, birim_fiyat: '75.50' }])

  const yeni = await siparisVer(db, ALICI, [{ urun_id: 1, adet: 1 }])
  assert.deepEqual(yeni, { siparis_id: 2, toplam_fiyat: 75.5 })
  await db.close()
})
