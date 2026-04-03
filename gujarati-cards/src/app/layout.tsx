import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Gujarati Card Games',
  description: 'Play Mendicot, Satto, Kachu Phool, 420 & Joker with friends online!',
  manifest: '/manifest.json',
  themeColor: '#0f3d26',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Cards',
  },
  openGraph: {
    title: 'Gujarati Card Games',
    description: 'Play Mendicot, Satto, Kachu Phool with friends!',
    type: 'website',
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="felt-bg min-h-screen">
        {children}
      </body>
    </html>
  )
}
