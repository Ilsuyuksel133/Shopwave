'use client'
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type SepetUrun = {
  id: number
  isim: string
  fiyat: number
  stok: number
  adet: number
  gorsel_url: string
}

// Aynı sepet tekrar gönderilirse aynı istek numarası kullanılır; böylece
// bağlantı koptuktan sonra yeniden denemek ikinci bir sipariş oluşturmaz.
function istekNumarasi(urunler: { urun_id: number; adet: number }[]) {
  const icerik = JSON.stringify(urunler)
  const kayitli = JSON.parse(localStorage.getItem('siparis_istegi') || 'null')
  if (kayitli?.icerik === icerik) return kayitli.id as string

  const id = crypto.randomUUID()
  localStorage.setItem('siparis_istegi', JSON.stringify({ id, icerik }))
  return id
}

export default function Sepet() {
  const [sepet, setSepet] = useState<SepetUrun[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [basari, setBasari] = useState(false)
  const [hata, setHata] = useState('')
  const [odenen, setOdenen] = useState(0)
  const router = useRouter()

  // Sepet tarayıcıda eskimiş olabilir: fiyat ve stoğu veritabanından tazele.
  async function sepetiGuncelle(eskiSepet: SepetUrun[]) {
    const { data } = await supabase
      .from('urunler')
      .select('id, isim, fiyat, stok, gorsel_url')
      .in('id', eskiSepet.map((urun) => urun.id))
    if (!data) return

    const guncel = new Map((data as Omit<SepetUrun, 'adet'>[]).map((urun) => [urun.id, urun]))
    // Bu sırada sepette yapılan adet değişiklikleri korunur.
    setSepet((simdiki) => {
      const yeniSepet = simdiki.map((urun) => ({ ...urun, stok: 0, ...guncel.get(urun.id) }))
      localStorage.setItem('sepet', JSON.stringify(yeniSepet))
      return yeniSepet
    })
  }

  useEffect(() => {
    const kayitliSepet: SepetUrun[] = JSON.parse(localStorage.getItem('sepet') || '[]')
    if (kayitliSepet.length === 0) return
    setSepet(kayitliSepet)
    sepetiGuncelle(kayitliSepet)
  }, [])

  function adetGuncelle(id: number, yeniAdet: number) {
    if (yeniAdet < 1) return
    const yeniSepet = sepet.map((urun) =>
      urun.id === id ? { ...urun, adet: yeniAdet } : urun
    )
    setSepet(yeniSepet)
    localStorage.setItem('sepet', JSON.stringify(yeniSepet))
  }

  function urunSil(id: number) {
    const yeniSepet = sepet.filter((urun) => urun.id !== id)
    setSepet(yeniSepet)
    localStorage.setItem('sepet', JSON.stringify(yeniSepet))
  }

  async function siparisOlustur() {
    setYukleniyor(true)
    setHata('')

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      router.push('/giris')
      return
    }

    // Fiyat gönderilmiyor: tutarı veritabanı kendi fiyatlarıyla hesaplar.
    const urunler = sepet.map((urun) => ({ urun_id: urun.id, adet: urun.adet }))
    const { data: siparis, error } = await supabase.rpc('siparis_olustur', {
      p_urunler: urunler,
      p_istek_id: istekNumarasi(urunler),
    })

    if (error) {
      // P0001: fonksiyonun kullanıcı için yazdığı mesajlar (ör. stok yetersiz)
      setHata(error.code === 'P0001'
        ? error.message
        : 'Siparişin onayı alınamadı. Tekrar deneyebilirsin, aynı sipariş iki kez oluşmaz.')
      await sepetiGuncelle(sepet)
      setYukleniyor(false)
      return
    }

    setOdenen(siparis.toplam_fiyat)
    localStorage.removeItem('sepet')
    localStorage.removeItem('siparis_istegi')
    setSepet([])
    setBasari(true)
    setYukleniyor(false)
  }

  const toplam = sepet.reduce((acc, urun) => acc + urun.fiyat * urun.adet, 0)

  const stokYetersiz = sepet.some((urun) => urun.adet > urun.stok)

  if (basari) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="text-center py-24 px-4">
          <div className="text-6xl mb-4">🎉</div>
          <h1 className="text-2xl font-bold mb-2">Siparişin Alındı!</h1>
          <p className="text-gray-500 mb-6">Toplam tutar: {odenen.toLocaleString('tr-TR')} ₺</p>
          <div className="flex gap-3 justify-center">
            <Link href="/siparislerim" className="bg-orange-500 text-white px-6 py-3 rounded-xl hover:bg-orange-600">
              Siparişlerimi Gör
            </Link>
            <Link href="/urunler" className="border border-orange-500 text-orange-500 px-6 py-3 rounded-xl hover:bg-orange-50">
              Alışverişe Devam Et
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Sepetim</h1>

        {sepet.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-4xl mb-4">🛒</p>
            <p className="text-gray-500 text-lg mb-4">Sepetiniz boş</p>
            <Link href="/urunler" className="bg-orange-500 text-white px-6 py-3 rounded-xl hover:bg-orange-600">
              Alışverişe Başla
            </Link>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row gap-6">
            <div className="flex-1 flex flex-col gap-3">
              {sepet.map((urun) => (
                <div key={urun.id} className="bg-white rounded-2xl border p-4 flex items-center gap-4">
                  <div className="w-20 h-20 bg-gray-100 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0">
                    {urun.gorsel_url ? (
                      <img src={urun.gorsel_url} alt={urun.isim} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl">📦</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">{urun.isim}</p>
                    <p className="text-orange-500 font-bold">{urun.fiyat.toLocaleString('tr-TR')} ₺</p>
                    {urun.adet > urun.stok && (
                      <p className="text-red-500 text-sm">
                        {urun.stok === 0 ? 'Stokta yok' : `Stokta yalnızca ${urun.stok} adet var`}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => adetGuncelle(urun.id, urun.adet - 1)} className="w-8 h-8 rounded-full border flex items-center justify-center hover:bg-gray-100 font-bold">-</button>
                    <span className="w-8 text-center font-medium">{urun.adet}</span>
                    <button onClick={() => adetGuncelle(urun.id, urun.adet + 1)} className="w-8 h-8 rounded-full border flex items-center justify-center hover:bg-gray-100 font-bold">+</button>
                  </div>
                  <div className="text-right ml-4">
                    <p className="font-bold">{(urun.fiyat * urun.adet).toLocaleString('tr-TR')} ₺</p>
                    <button onClick={() => urunSil(urun.id)} className="text-red-400 text-sm hover:text-red-600 mt-1">Sil</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="md:w-72">
              <div className="bg-white rounded-2xl border p-5 sticky top-4">
                <h2 className="font-bold text-lg mb-4">Sipariş Özeti</h2>
                <div className="flex justify-between mb-2 text-gray-600">
                  <span>Ara Toplam</span>
                  <span>{toplam.toLocaleString('tr-TR')} ₺</span>
                </div>
                <div className="flex justify-between mb-2 text-gray-600">
                  <span>Kargo</span>
                  <span className="text-green-500">Ücretsiz</span>
                </div>
                <div className="border-t my-3"></div>
                <div className="flex justify-between font-bold text-lg mb-4">
                  <span>Toplam</span>
                  <span className="text-orange-500">{toplam.toLocaleString('tr-TR')} ₺</span>
                </div>
                {hata && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">{hata}</div>}
                <button
                  onClick={siparisOlustur}
                  disabled={yukleniyor || stokYetersiz}
                  className="w-full bg-orange-500 text-white py-3 rounded-xl font-semibold hover:bg-orange-600 disabled:opacity-50"
                >
                  {yukleniyor ? 'İşleniyor...' : 'Siparişi Tamamla'}
                </button>
                <Link href="/urunler" className="block text-center text-sm text-gray-500 mt-3 hover:text-orange-500">
                  Alışverişe Devam Et
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}