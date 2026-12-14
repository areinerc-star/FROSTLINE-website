import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// The store is a single page today; add product pages here when they get their own URLs.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/`, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 }]
}
