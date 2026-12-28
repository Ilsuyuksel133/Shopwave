import { durumlar } from '../lib/durum'

export default function DurumEtiketi({ durum }: { durum: string }) {
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-medium ${durumlar[durum]?.renk ?? 'bg-gray-100 text-gray-600'}`}>
      {durumlar[durum]?.ad ?? durum}
    </span>
  )
}
