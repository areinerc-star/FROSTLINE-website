import type { Metadata } from 'next'
import { Antonio } from 'next/font/google'

// Brand headline face (Antonio). Body copy uses Times New Roman, per the FROSTLINE brand guide.
const antonio = Antonio({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-antonio', display: 'swap' })

// The merchant portal must never appear in Google.
export const metadata: Metadata = {
  title: 'Merchant Portal | FROSTLINE PH',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={antonio.variable}>{children}</div>
}
