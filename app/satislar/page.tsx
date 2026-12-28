'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { durumDegistir } from '../lib/durum'
import Navbar from '../components/Navbar'
import DurumEtiketi from '../components/DurumEtiketi'
import { useRouter } from 'next/navigation'

type Satis = {
  id: number
  siparis_id: number
  urun_ismi: string
  adet: number
  birim_fiyat: number
  durum: string
  olusturma_tarihi: string
}

const sonrakiAdim: Record<string, { durum: string; buton: string }> = {
  beklemede: { durum: 'onaylandi', buton: 'Onayla' },
  onaylandi: { durum: 'kargoda', buton: 'Kargoya ver' },
  kargoda: { durum: 'teslim edildi', buton: 'Teslim edildi' },
}

export default function Satislar() {
  const [satislar, setSatislar] = useState<Satis[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [islenen, setIslenen] = useState<number | null>(null)
  const [iptalOnay, setIptalOnay] = useState<number | null>(null)
  const [hata, setHata] = useState('')
  const router = useRouter()

  async function satislariGetir() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/giris'); return }

    const { data, error } = await supabase
      .from('siparis_urunleri')
      .select('id, siparis_id, urun_ismi, adet, birim_fiyat, durum, olusturma_tarihi')
      .eq('satici_id', user.id)
      .order('id', { ascending: false })

    if (error) setHata('Siparişler yüklenemedi. Sayfayı yenileyip tekrar dene.')
    else setSatislar(data)
    setYukleniyor(false)
  }

  async function degistir(id: number, yeniDurum: string) {
    setIslenen(id)
    setIptalOnay(null)
    setHata(await durumDegistir(id, yeniDurum))
    await satislariGetir()
    setIslenen(null)
  }

  useEffect(() => {
    satislariGetir()
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Gelen Siparişler</h1>

        {hata && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">{hata}</div>}
        {yukleniyor && <p className="text-gray-400">Yükleniyor...</p>}

        {!yukleniyor && !hata && satislar.length === 0 && (
          <div className="text-center py-20">
            <p className="text-4xl mb-3">📭</p>
            <p className="text-gray-500 text-lg">Henüz sipariş gelmedi</p>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {satislar.map((satis) => {
            const adim = sonrakiAdim[satis.durum]
            return (
              <div key={satis.id} className="bg-white rounded-2xl border p-5 flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-48">
                  <p className="text-sm text-gray-500">
                    Sipariş #{satis.siparis_id} · {new Date(satis.olusturma_tarihi).toLocaleDateString('tr-TR')}
                  </p>
                  <p className="font-medium text-gray-800">{satis.urun_ismi}</p>
                  <p className="text-sm text-gray-600">
                    {satis.adet} adet · {(satis.birim_fiyat * satis.adet).toLocaleString('tr-TR')} ₺
                  </p>
                </div>
                <DurumEtiketi durum={satis.durum} />
                {iptalOnay === satis.id ? (
                  <div className="flex gap-2">
                    <button onClick={() => degistir(satis.id, 'iptal')}
                      className="bg-red-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-red-600">
                      Evet, iptal et
                    </button>
                    <button onClick={() => setIptalOnay(null)}
                      className="bg-gray-100 text-gray-600 px-4 py-2 rounded-xl text-sm hover:bg-gray-200">
                      Vazgeç
                    </button>
                  </div>
                ) : adim && (
                  <div className="flex gap-2">
                    <button onClick={() => degistir(satis.id, adim.durum)} disabled={islenen === satis.id}
                      className="bg-orange-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-orange-600 disabled:opacity-50">
                      {adim.buton}
                    </button>
                    {satis.durum === 'beklemede' && (
                      <button onClick={() => setIptalOnay(satis.id)} disabled={islenen === satis.id}
                        className="bg-red-50 text-red-500 px-4 py-2 rounded-xl text-sm font-medium hover:bg-red-100 disabled:opacity-50">
                        İptal et
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
