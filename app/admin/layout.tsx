import type { Metadata } from 'next'

// The merchant portal must never appear in Google.
export const metadata: Metadata = {
  title: 'Merchant Portal | FROSTLINE PH',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
