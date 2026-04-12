import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Pazaryeri',
  description: 'Basit bir e-ticaret sitesi',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="tr">
      <body className="bg-gray-50 min-h-screen">
        {children}
      </body>
    </html>
  )
}