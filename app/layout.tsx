import { Analytics } from '@vercel/analytics/next'
import type { Metadata } from 'next'
import { poolName } from '@/lib/pool'
import './globals.css'

export const metadata: Metadata = {
  title: poolName,
  description: 'Pronósticos de fútbol y clasificación de tu grupo.',
  icons: { icon: '/icon.svg' },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className="bg-background">
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
