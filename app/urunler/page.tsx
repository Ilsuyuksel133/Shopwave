'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

type Urun = {
  id: number
  isim: string
  fiyat: number
  gorsel_url: string
  aciklama: string
  stok: number
  kategori: string
}

const kategoriler = ['Hepsi', 'Elektronik', 'Giyim', 'Ev & Yaşam', 'Spor', 'Kitap & Hobi']

function UrunlerIcerik() {
  const [urunler, setUrunler] = useState<Urun[]>([])
  const [filtrelenmis, setFiltrelenmis] = useState<Urun[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [arama, setArama] = useState('')
  const [aktifKategori, setAktifKategori] = useState('Hepsi')
  const [eklendi, setEklendi] = useState<number | null>(null)
  const searchParams = useSearchParams()

  useEffect(() => {
    const kategoriParam = searchParams.get('kategori')
    if (kategoriParam) setAktifKategori(kategoriParam)
    urunleriGetir()
  }, [])

  useEffect(() => {
    filtrele()
  }, [arama, aktifKategori, urunler])

  async function urunleriGetir() {
    const { data } = await supabase
      .from('urunler')
      .select('*')
      .order('olusturma_tarihi', { ascending: false })
    if (data) setUrunler(data)
    setYukleniyor(false)
  }

  function filtrele() {
    let sonuc = urunler
    if (arama) {
      sonuc = sonuc.filter((u) =>
        u.isim.toLowerCase().includes(arama.toLowerCase())
      )
    }
    if (aktifKategori !== 'Hepsi') {
      sonuc = sonuc.filter((u) => u.kategori === aktifKategori)
    }
    setFiltrelenmis(sonuc)
  }

  function sepeteEkle(urun: Urun) {
    const mevcutSepet = JSON.parse(localStorage.getItem('sepet') || '[]')
    const mevcutUrun = mevcutSepet.find((u: any) => u.id === urun.id)
    let yeniSepet
    if (mevcutUrun) {
      yeniSepet = mevcutSepet.map((u: any) =>
        u.id === urun.id ? { ...u, adet: u.adet + 1 } : u
      )
    } else {
      yeniSepet = [...mevcutSepet, { ...urun, adet: 1 }]
    }
    localStorage.setItem('sepet', JSON.stringify(yeniSepet))
    setEklendi(urun.id)
    setTimeout(() => setEklendi(null), 1500)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-6xl mx-auto px-4 py-8">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <h1 className="text-2xl font-bold">Tüm Ürünler</h1>
          <input
            type="text"
            placeholder="🔍  Ürün ara..."
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            className="border rounded-xl px-4 py-2 w-full md:w-72 focus:outline-none focus:ring-2 focus:ring-orange-300 bg-white"
          />
        </div>

        <div className="flex gap-2 flex-wrap mb-8">
          {kategoriler.map((k) => (
            <button
              key={k}
              onClick={() => setAktifKategori(k)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                aktifKategori === k
                  ? 'bg-orange-500 text-white'
                  : 'bg-white border text-gray-600 hover:border-orange-300'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        {yukleniyor && (
          <div className="text-center py-20">
            <p className="text-gray-400">Ürünler yükleniyor...</p>
          </div>
        )}

        {!yukleniyor && filtrelenmis.length === 0 && (
          <div className="text-center py-20">
            <p className="text-4xl mb-3">🔍</p>
            <p className="text-gray-500 text-lg">Ürün bulunamadı</p>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {filtrelenmis.map((urun) => (
            <div key={urun.id} className="bg-white rounded-2xl border shadow-sm hover:shadow-md transition-all overflow-hidden">
              <div className="bg-gray-100 h-48 flex items-center justify-center overflow-hidden">
                {urun.gorsel_url ? (
                  <img src={urun.gorsel_url} alt={urun.isim} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-5xl">📦</span>
                )}
              </div>
              <div className="p-4">
                {urun.kategori && (
                  <span className="text-xs bg-orange-50 text-orange-500 px-2 py-0.5 rounded-full">{urun.kategori}</span>
                )}
                <p className="font-medium text-gray-800 truncate mt-1">{urun.isim}</p>
                <p className="text-orange-500 font-bold text-lg mt-1">{urun.fiyat.toLocaleString('tr-TR')} ₺</p>
                <p className="text-xs text-gray-400 mt-1">Stok: {urun.stok}</p>
                <button
                  onClick={() => sepeteEkle(urun)}
                  disabled={urun.stok === 0}
                  className={`w-full mt-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    eklendi === urun.id
                      ? 'bg-green-500 text-white'
                      : urun.stok === 0
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-orange-500 text-white hover:bg-orange-600'
                  }`}
                >
                  {eklendi === urun.id ? '✓ Eklendi!' : urun.stok === 0 ? 'Stokta Yok' : 'Sepete Ekle'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Urunler() {
  return (
    <Suspense>
      <UrunlerIcerik />
    </Suspense>
  )
}