import { supabase } from './supabase'

export const durumlar: Record<string, { ad: string; renk: string }> = {
  beklemede: { ad: 'Beklemede', renk: 'bg-yellow-100 text-yellow-700' },
  onaylandi: { ad: 'Onaylandı', renk: 'bg-blue-100 text-blue-700' },
  kargoda: { ad: 'Kargoda', renk: 'bg-purple-100 text-purple-700' },
  'teslim edildi': { ad: 'Teslim edildi', renk: 'bg-green-100 text-green-700' },
  iptal: { ad: 'İptal edildi', renk: 'bg-gray-200 text-gray-600' },
}

// Hangi geçişe izin verildiğine veritabanı karar verir (0006_siparis_durumu.sql).
// Başarılıysa boş metin, değilse kullanıcıya gösterilecek hatayı döndürür.
export async function durumDegistir(kalemId: number, yeniDurum: string): Promise<string> {
  const { error } = await supabase.rpc('siparis_durumu_degistir', {
    p_kalem_id: kalemId,
    p_yeni_durum: yeniDurum,
  })
  if (!error) return ''
  return error.code === 'P0001' ? error.message : 'Durum değiştirilemedi. Tekrar dene.'
}
