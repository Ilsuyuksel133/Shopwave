'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function Kayit() {
  const [isim, setIsim] = useState('')
  const [email, setEmail] = useState('')
  const [sifre, setSifre] = useState('')
  const [rol, setRol] = useState('alici')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState('')
  const [bilgi, setBilgi] = useState('')
  const router = useRouter()

  async function kayitOl() {
    setYukleniyor(true)
    setHata('')

    const { data, error } = await supabase.auth.signUp({
      email,
      password: sifre,
      // Profili veritabanı bu bilgilerle oluşturur (0001_tablolar.sql)
      options: { data: { isim, rol } },
    })

    if (error) {
      setHata(error.message)
      setYukleniyor(false)
      return
    }

    if (!data.session) {
      setBilgi('Hesabını etkinleştirmek için e-postana gelen bağlantıya tıkla.')
      setYukleniyor(false)
      return
    }

    router.push('/')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white p-8 rounded-2xl shadow-sm border w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">Kayıt Ol</h1>

        {hata && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">
            {hata}
          </div>
        )}

        {bilgi && (
          <div className="bg-green-50 text-green-600 p-3 rounded-lg mb-4 text-sm">
            {bilgi}
          </div>
        )}

        <div className="flex flex-col gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">İsim</label>
            <input
              type="text"
              value={isim}
              onChange={(e) => setIsim(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
              placeholder="Adın Soyadın"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
              placeholder="ornek@email.com"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Şifre</label>
            <input
              type="password"
              value={sifre}
              onChange={(e) => setSifre(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
              placeholder="En az 6 karakter"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Hesap Türü</label>
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-300"
            >
              <option value="alici">Alıcı — Ürün satın almak istiyorum</option>
              <option value="satici">Satıcı — Ürün satmak istiyorum</option>
            </select>
          </div>

          <button
            onClick={kayitOl}
            disabled={yukleniyor}
            className="bg-orange-500 text-white py-3 rounded-lg font-semibold hover:bg-orange-600 disabled:opacity-50 mt-2"
          >
            {yukleniyor ? 'Kayıt olunuyor...' : 'Kayıt Ol'}
          </button>

          <p className="text-center text-sm text-gray-500">
            Zaten hesabın var mı?{' '}
            <Link href="/giris" className="text-orange-500 hover:underline">
              Giriş yap
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}