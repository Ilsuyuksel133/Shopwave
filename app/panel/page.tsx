'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import { useRouter } from 'next/navigation'

type Urun = {
  id: number
  isim: string
  aciklama: string
  fiyat: number
  stok: number
  gorsel_url: string
  kategori: string
}

export default function Panel() {
  const [isim, setIsim] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [fiyat, setFiyat] = useState('')
  const [stok, setStok] = useState('')
  const [kategori, setKategori] = useState('')
  const [gorsel, setGorsel] = useState<File | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [basari, setBasari] = useState('')
  const [hata, setHata] = useState('')
  const [urunlerim, setUrunlerim] = useState<Urun[]>([])
  const [duzenleId, setDuzenleId] = useState<number | null>(null)
  const [silOnay, setSilOnay] = useState<number | null>(null)
  const router = useRouter()

  useEffect(() => {
    kullaniciyiKontrolEt()
    urunleriGetir()
  }, [])

  async function kullaniciyiKontrolEt() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/giris'); return }
    const { data: profile } = await supabase
      .from('profiles').select('rol').eq('id', user.id).single()
    if (profile?.rol !== 'satici') router.push('/')
  }

  async function urunleriGetir() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase
      .from('urunler').select('*')
      .eq('satici_id', user.id)
      .order('olusturma_tarihi', { ascending: false })
    if (data) setUrunlerim(data)
  }

  function duzenlemeyiBaslat(urun: Urun) {
    setDuzenleId(urun.id)
    setIsim(urun.isim)
    setAciklama(urun.aciklama || '')
    setFiyat(String(urun.fiyat))
    setStok(String(urun.stok))
    setKategori(urun.kategori || '')
    setGorsel(null)
    setBasari('')
    setHata('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function duzenlemeyiIptalEt() {
    setDuzenleId(null)
    setIsim('')
    setAciklama('')
    setFiyat('')
    setStok('')
    setKategori('')
    setGorsel(null)
    setBasari('')
    setHata('')
  }

  async function kaydet() {
    setYukleniyor(true)
    setHata('')
    setBasari('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    let gorsel_url = urunlerim.find(u => u.id === duzenleId)?.gorsel_url || ''

    if (gorsel) {
      const dosyaAdi = `${user.id}/${Date.now()}.${gorsel.name.split('.').pop()}`
      const { error: yuklemeHatasi } = await supabase.storage
        .from('urun-gorselleri').upload(dosyaAdi, gorsel)
      if (yuklemeHatasi) {
        setHata('Görsel yüklenemedi: ' + yuklemeHatasi.message)
        setYukleniyor(false)
        return
      }
      const { data: urlData } = supabase.storage
        .from('urun-gorselleri').getPublicUrl(dosyaAdi)
      gorsel_url = urlData.publicUrl
    }

    if (duzenleId) {
      // Stok değiştirilmediyse gönderme: form açıkken gelen siparişin düştüğü
      // stoğu eski sayıyla ezmeyelim.
      const eskiStok = urunlerim.find(u => u.id === duzenleId)?.stok
      const yeniStok = parseInt(stok)
      const { error } = await supabase.from('urunler').update({
        isim, aciklama,
        fiyat: parseFloat(fiyat),
        ...(yeniStok !== eskiStok && { stok: yeniStok }),
        kategori,
        gorsel_url,
      }).eq('id', duzenleId)

      if (error) { setHata('Güncellenemedi: ' + error.message) }
      else { setBasari('Ürün güncellendi!'); duzenlemeyiIptalEt(); urunleriGetir() }
    } else {
      const { error } = await supabase.from('urunler').insert({
        satici_id: user.id, isim, aciklama,
        fiyat: parseFloat(fiyat),
        stok: parseInt(stok),
        kategori,
        gorsel_url,
      })
      if (error) { setHata('Eklenemedi: ' + error.message) }
      else { setBasari('Ürün eklendi!'); duzenlemeyiIptalEt(); urunleriGetir() }
    }

    setYukleniyor(false)
  }

  async function urunSil(id: number) {
    await supabase.from('urunler').delete().eq('id', id)
    setSilOnay(null)
    urunleriGetir()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-8">Satıcı Paneli</h1>

        <div className="bg-white rounded-2xl border p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4">
            {duzenleId ? '✏️ Ürünü Düzenle' : '➕ Yeni Ürün Ekle'}
          </h2>

          {hata && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">{hata}</div>}
          {basari && <div className="bg-green-50 text-green-600 p-3 rounded-lg mb-4 text-sm">{basari}</div>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Ürün Adı</label>
              <input type="text" value={isim} onChange={(e) => setIsim(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="Ürün adını girin" />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Fiyat (₺)</label>
              <input type="number" value={fiyat} onChange={(e) => setFiyat(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="0.00" />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">Stok Adedi</label>
              <input type="number" value={stok} onChange={(e) => setStok(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="0" />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1">
                Ürün Görseli {duzenleId && <span className="text-gray-400 font-normal">(değiştirmek için seç)</span>}
              </label>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => setGorsel(e.target.files?.[0] || null)}
                className="w-full border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300" />
            </div>

            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 block mb-1">Kategori</label>
              <select value={kategori} onChange={(e) => setKategori(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300">
                <option value="">Kategori Seç</option>
                <option value="Elektronik">💻 Elektronik</option>
                <option value="Giyim">👕 Giyim</option>
                <option value="Ev & Yaşam">🏠 Ev & Yaşam</option>
                <option value="Spor">⚽ Spor</option>
                <option value="Kitap & Hobi">📚 Kitap & Hobi</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="text-sm font-medium text-gray-700 block mb-1">Açıklama</label>
              <textarea value={aciklama} onChange={(e) => setAciklama(e.target.value)}
                className="w-full border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
                placeholder="Ürün açıklaması" rows={3} />
            </div>
          </div>

          <div className="flex gap-3 mt-4">
            <button onClick={kaydet} disabled={yukleniyor || !isim || !fiyat || !stok}
              className="bg-orange-500 text-white px-6 py-2 rounded-xl font-semibold hover:bg-orange-600 disabled:opacity-50">
              {yukleniyor ? 'Kaydediliyor...' : duzenleId ? 'Güncelle' : 'Ürün Ekle'}
            </button>
            {duzenleId && (
              <button onClick={duzenlemeyiIptalEt}
                className="border border-gray-300 text-gray-600 px-6 py-2 rounded-xl hover:bg-gray-50">
                İptal
              </button>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-4">Ürünlerim ({urunlerim.length})</h2>
          {urunlerim.length === 0 ? (
            <p className="text-gray-400 text-sm">Henüz ürün eklemediniz.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {urunlerim.map((urun) => (
                <div key={urun.id} className="bg-white border rounded-2xl p-4 flex items-center gap-4">
                  <div className="w-16 h-16 bg-gray-100 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0">
                    {urun.gorsel_url ? (
                      <img src={urun.gorsel_url} alt={urun.isim} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-2xl">📦</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{urun.isim}</p>
                    <p className="text-orange-500 font-bold">{urun.fiyat.toLocaleString('tr-TR')} ₺</p>
                    {urun.kategori && (
                      <span className="text-xs bg-orange-50 text-orange-500 px-2 py-0.5 rounded-full">{urun.kategori}</span>
                    )}
                  </div>
                  <div className="text-right mr-4">
                    <p className="text-sm text-gray-500">Stok</p>
                    <p className="font-bold">{urun.stok}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => duzenlemeyiBaslat(urun)}
                      className="bg-blue-50 text-blue-600 px-4 py-2 rounded-xl text-sm font-medium hover:bg-blue-100">
                      Düzenle
                    </button>
                    {silOnay === urun.id ? (
                      <div className="flex gap-2 items-center">
                        <span className="text-sm text-gray-500">Emin misin?</span>
                        <button onClick={() => urunSil(urun.id)}
                          className="bg-red-500 text-white px-3 py-2 rounded-xl text-sm hover:bg-red-600">
                          Evet, Sil
                        </button>
                        <button onClick={() => setSilOnay(null)}
                          className="bg-gray-100 text-gray-600 px-3 py-2 rounded-xl text-sm hover:bg-gray-200">
                          İptal
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => setSilOnay(urun.id)}
                        className="bg-red-50 text-red-500 px-4 py-2 rounded-xl text-sm font-medium hover:bg-red-100">
                        Sil
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}