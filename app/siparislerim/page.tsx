'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Siparis = {
  id: number
  toplam_fiyat: number
  durum: string
  olusturma_tarihi: string
  siparis_urunleri: {
    adet: number
    birim_fiyat: number
    urun_ismi: string
    urunler: { gorsel_url: string } | null
  }[]
}

const durumRenk: Record<string, string> = {
  beklemede: 'bg-yellow-100 text-yellow-700',
  onaylandi: 'bg-blue-100 text-blue-700',
  kargoda: 'bg-purple-100 text-purple-700',
  'teslim edildi': 'bg-green-100 text-green-700',
}

export default function Siparislerim() {
  const [siparisler, setSiparisler] = useState<Siparis[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const router = useRouter()

  useEffect(() => {
    siparisleriGetir()
  }, [])

  async function siparisleriGetir() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/giris'); return }

    const { data } = await supabase
      .from('siparisler')
      .select(`
        *,
        siparis_urunleri (
          adet,
          birim_fiyat,
          urun_ismi,
          urunler ( gorsel_url )
        )
      `)
      .eq('alici_id', user.id)
      .order('olusturma_tarihi', { ascending: false })

    if (data) setSiparisler(data as any)
    setYukleniyor(false)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Siparişlerim</h1>

        {yukleniyor && <p className="text-gray-400">Yükleniyor...</p>}

        {!yukleniyor && siparisler.length === 0 && (
          <div className="text-center py-20">
            <p className="text-4xl mb-3">📦</p>
            <p className="text-gray-500 text-lg mb-4">Henüz siparişin yok</p>
            <Link href="/urunler" className="bg-orange-500 text-white px-6 py-3 rounded-xl hover:bg-orange-600">
              Alışverişe Başla
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-4">
          {siparisler.map((siparis) => (
            <div key={siparis.id} className="bg-white rounded-2xl border p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm text-gray-400">Sipariş #{siparis.id}</p>
                  <p className="text-sm text-gray-400">
                    {new Date(siparis.olusturma_tarihi).toLocaleDateString('tr-TR')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${durumRenk[siparis.durum] || 'bg-gray-100 text-gray-600'}`}>
                    {siparis.durum}
                  </span>
                  <span className="font-bold text-orange-500">{siparis.toplam_fiyat.toLocaleString('tr-TR')} ₺</span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {siparis.siparis_urunleri?.map((item, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
                      {item.urunler?.gorsel_url ? (
                        <img src={item.urunler.gorsel_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span>📦</span>
                      )}
                    </div>
                    <span className="flex-1">{item.urun_ismi}</span>
                    <span>{item.adet} adet</span>
                    <span className="font-medium">{(item.birim_fiyat * item.adet).toLocaleString('tr-TR')} ₺</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}