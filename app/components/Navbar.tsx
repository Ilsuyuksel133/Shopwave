'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'next/navigation'

export default function Navbar() {
  const [kullanici, setKullanici] = useState<any>(null)
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setKullanici(user))
    supabase.auth.onAuthStateChange((_event, session) => {
      setKullanici(session?.user ?? null)
    })
  }, [])

  async function cikisYap() {
    await supabase.auth.signOut()
    router.push('/')
  }

  return (
    <nav className="bg-white shadow-sm border-b sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link href="/" className="text-xl font-bold text-orange-500">
          Pazaryeri
        </Link>
        <div className="flex gap-4 items-center">
          <Link href="/urunler" className="text-gray-600 hover:text-orange-500 text-sm font-medium">
            Ürünler
          </Link>
          {kullanici && (
            <>
              <Link href="/siparislerim" className="text-gray-600 hover:text-orange-500 text-sm font-medium">
                Siparişlerim
              </Link>
              <Link href="/panel" className="text-gray-600 hover:text-orange-500 text-sm font-medium">
                Panel
              </Link>
            </>
          )}
          <Link href="/sepet" className="text-gray-600 hover:text-orange-500 text-sm font-medium">
            🛒 Sepet
          </Link>
          {kullanici ? (
            <button
              onClick={cikisYap}
              className="bg-gray-100 text-gray-700 px-4 py-2 rounded-xl text-sm hover:bg-gray-200 font-medium"
            >
              Çıkış Yap
            </button>
          ) : (
            <Link href="/giris" className="bg-orange-500 text-white px-4 py-2 rounded-xl hover:bg-orange-600 text-sm font-medium">
              Giriş Yap
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}