'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { durumDegistir } from '../lib/durum'
import Navbar from '../components/Navbar'
import DurumEtiketi from '../components/DurumEtiketi'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Siparis = {
  id: number
  toplam_fiyat: number
  olusturma_tarihi: string
  siparis_urunleri: {
    id: number
    durum: string
    adet: number
    birim_fiyat: number
    urun_ismi: string
    urunler: { gorsel_url: string } | null
  }[]
}

export default function Siparislerim() {
  const [siparisler, setSiparisler] = useState<Siparis[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [iptalOnay, setIptalOnay] = useState<number | null>(null)
  const [hata, setHata] = useState('')
  const router = useRouter()

  async function siparisleriGetir() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/giris'); return }

    const { data } = await supabase
      .from('siparisler')
      .select(`
        *,
        siparis_urunleri (
          id,
          durum,
          adet,
          birim_fiyat,
          urun_ismi,
          urunler ( gorsel_url )
        )
      `)
      .eq('alici_id', user.id)
      .order('olusturma_tarihi', { ascending: false })

    if (data) setSiparisler(data as unknown as Siparis[])
    setYukleniyor(false)
  }

  async function iptalEt(kalemId: number) {
    setIptalOnay(null)
    setHata(await durumDegistir(kalemId, 'iptal'))
    await siparisleriGetir()
  }

  function iptalTutari(siparis: Siparis) {
    return siparis.siparis_urunleri
      .filter((item) => item.durum === 'iptal')
      .reduce((acc, item) => acc + item.birim_fiyat * item.adet, 0)
  }

  useEffect(() => {
    siparisleriGetir()
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Siparişlerim</h1>

        {hata && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">{hata}</div>}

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
                <div className="text-right">
                  <p className="font-bold text-orange-500">{siparis.toplam_fiyat.toLocaleString('tr-TR')} ₺</p>
                  {iptalTutari(siparis) > 0 && (
                    <p className="text-sm text-gray-500">İptal edilen: {iptalTutari(siparis).toLocaleString('tr-TR')} ₺</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {siparis.siparis_urunleri.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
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
                    <DurumEtiketi durum={item.durum} />
                    {item.durum === 'beklemede' && (iptalOnay === item.id ? (
                      <>
                        <button onClick={() => iptalEt(item.id)}
                          className="bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600">
                          Evet, iptal et
                        </button>
                        <button onClick={() => setIptalOnay(null)}
                          className="bg-gray-100 text-gray-600 px-3 py-1 rounded-lg hover:bg-gray-200">
                          Vazgeç
                        </button>
                      </>
                    ) : (
                      <button onClick={() => setIptalOnay(item.id)}
                        className="text-red-500 hover:text-red-700 font-medium">
                        İptal et
                      </button>
                    ))}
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