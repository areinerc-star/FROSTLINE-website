// Picture for an ordered item: the real product photo (first model photo) in the ordered colour.
// Works for new orders (have a sku) and older ones (name only, e.g. "PR PROJECT Cycling Short (M, Black)").

import { FROSTLINE_PRODUCTS, TEST_PRODUCTS, type CatalogProduct } from './catalog'

const ALL = [...FROSTLINE_PRODUCTS, ...TEST_PRODUCTS]

function findProduct(item: { sku?: string; name?: string }): CatalogProduct | undefined {
  if (item.sku) {
    const bySku = ALL.find((c) => c.sku === item.sku)
    if (bySku) return bySku
  }
  const name = (item.name || '').toLowerCase().trim()
  if (!name) return undefined
  // Longest catalog name that the item name starts with ("FROSTLINE Singlet" vs "FROSTLINE Singlet lifestyle").
  return ALL.filter((c) => name === c.name.toLowerCase() || name.startsWith(c.name.toLowerCase() + ' ') || name.startsWith(c.name.toLowerCase() + '('))
    .sort((a, b) => b.name.length - a.name.length)[0]
}

function pickPath(p: CatalogProduct, color?: string, name?: string): string {
  const variants = p.colorVariations || {}
  const keys = Object.keys(variants)
  // Older orders keep the colour inside the name, e.g. "(M, Black)".
  const key =
    (color && keys.find((k) => k.toLowerCase() === color.toLowerCase())) ||
    (name && keys.find((k) => new RegExp(`\\b${k}\\b`, 'i').test(name)))
  return (key && variants[key]?.modelPhotos?.[0]) || p.lifestyleImg || Object.values(variants)[0]?.modelPhotos?.[0] || p.flatImg
}

/** WebP path for the site / dashboard, or null when the product is unknown. */
export function productImage(item: { sku?: string; name?: string; color?: string }): string | null {
  const p = findProduct(item)
  return p ? pickPath(p, item.color, item.name) : null
}

/** JPG thumbnail path for emails (public/email/products), or null. Email apps such as Outlook can't show WebP. */
export function productEmailImage(item: { sku?: string; name?: string; color?: string }): string | null {
  const path = productImage(item)
  if (!path) return null
  const base = path.split('/').pop()!.replace(/\.[a-z]+$/i, '')
  return `/email/products/${base}.jpg`
}
