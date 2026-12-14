import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Instrument_Serif } from 'next/font/google'
import './globals.css'
import { StructuredData } from '@/components/structured-data'
import { SITE_URL } from '@/lib/site'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
})

const DESCRIPTION =
  'FROSTLINE Official Philippines — running singlets, speedsuits, cycling shorts and athletic apparel. Crafted for dreamers, built for believers.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'FROSTLINE PH | Running Apparel — Wear Your Confidence',
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'FROSTLINE PH',
    title: 'FROSTLINE PH | Wear Your Confidence',
    description: DESCRIPTION,
    locale: 'en_PH',
    images: [{ url: '/images/hero-1.webp', alt: 'FROSTLINE athlete — Wear Your Confidence' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FROSTLINE PH | Wear Your Confidence',
    description: DESCRIPTION,
    images: ['/images/hero-1.webp'],
  },
  icons: {
    icon: [
      {
        url: '/FROSTLINEwhiteLOGOonly.png',
        type: 'image/png',
      },
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
    ],
    apple: '/apple-icon.png',
    shortcut: '/FROSTLINEwhiteLOGOonly.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#b3aa9c' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0e0c' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${instrumentSerif.variable}`} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {/* First hero slide is the largest thing on screen: fetch it early */}
        <link rel="preload" as="image" href="/images/hero-1.webp" fetchPriority="high" />
        <StructuredData />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}

