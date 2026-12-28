'use client'
import Navbar from './components/Navbar'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

const kategoriler = [
  { isim: 'Elektronik', emoji: '💻' },
  { isim: 'Giyim', emoji: '👕' },
  { isim: 'Ev & Yaşam', emoji: '🏠' },
  { isim: 'Spor', emoji: '⚽' },
  { isim: 'Kitap & Hobi', emoji: '📚' },
]

export default function AnaSayfa() {
  const [kullanici, setKullanici] = useState<any>(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setKullanici(user))
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      {/* Hero */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white py-24 text-center px-4">
        <h1 className="text-5xl font-bold mb-4">Shopwave&apos;e Hoş Geldin</h1>
        <p className="text-xl mb-8 opacity-90 max-w-xl mx-auto">
          Satıcıların ürünlerini keşfet, sepetine ekle, siparişini takip et.
        </p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Link href="/urunler" className="bg-white text-orange-500 px-8 py-3 rounded-xl font-semibold hover:bg-orange-50 transition-colors">
            Alışverişe Başla
          </Link>
          {!kullanici && (
            <Link href="/kayit" className="border-2 border-white text-white px-8 py-3 rounded-xl font-semibold hover:bg-white hover:text-orange-500 transition-colors">
              Ücretsiz Kayıt Ol
            </Link>
          )}
        </div>
      </div>

      {/* Kategoriler */}
      <div className="max-w-6xl mx-auto px-4 py-12">
        <h2 className="text-2xl font-bold mb-2">Kategoriler</h2>
        <p className="text-gray-500 mb-6">İlgilendiğin kategoriye göz at</p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {kategoriler.map((k) => (
            <Link
              key={k.isim}
              href={`/urunler?kategori=${k.isim}`}
              className="bg-white rounded-2xl p-6 text-center shadow-sm hover:shadow-md border hover:border-orange-300 transition-all group"
            >
              <div className="text-4xl mb-3">{k.emoji}</div>
              <p className="font-medium text-gray-700 group-hover:text-orange-500 transition-colors">{k.isim}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Neden Biz */}
      <div className="bg-white py-12 border-t border-b">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">Neden Shopwave?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { emoji: '🔒', baslik: 'Doğru Tutar', aciklama: 'Sipariş tutarı ürünün güncel fiyatıyla sunucuda hesaplanır' },
              { emoji: '📦', baslik: 'Güncel Stok', aciklama: 'Stok, sipariş anında kontrol edilir ve düşülür' },
              { emoji: '📋', baslik: 'Sipariş Takibi', aciklama: 'Tüm siparişlerini ve durumlarını tek sayfada gör' },
            ].map((item) => (
              <div key={item.baslik} className="text-center p-6 rounded-2xl bg-orange-50">
                <div className="text-4xl mb-3">{item.emoji}</div>
                <h3 className="font-bold text-lg mb-2">{item.baslik}</h3>
                <p className="text-gray-500 text-sm">{item.aciklama}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Giriş yapmamışsa CTA */}
      {!kullanici && (
        <div className="bg-orange-500 py-16 text-center px-4">
          <h2 className="text-3xl font-bold text-white mb-3">Hemen Üye Ol, Satmaya Başla!</h2>
          <p className="text-white opacity-90 mb-6">Ücretsiz satıcı hesabı aç, ürünlerini listele.</p>
          <Link href="/kayit" className="bg-white text-orange-500 px-8 py-3 rounded-xl font-semibold hover:bg-orange-50 transition-colors">
            Ücretsiz Kayıt Ol
          </Link>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-gray-800 text-gray-400 py-8 text-center text-sm">
        <p>© 2026 Shopwave</p>
      </footer>
    </div>
  )
}