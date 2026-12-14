// Picture for an ordered item: the shop's flat product shot, front view, in the ordered colour.
// Images are made by cutting the front half out of each colour's front+back image (public/images/products/front).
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
  const src = (key && variants[key]?.heroImg) || p.flatImg
  return src.includes('placeholder') ? p.flatImg : src
}

/** WebP path for the site / dashboard, or null when the product is unknown. */
export function productImage(item: { sku?: string; name?: string; color?: string }): string | null {
  const p = findProduct(item)
  if (!p) return null
  const base = pickPath(p, item.color, item.name).split('/').pop()!.replace(/\.[a-z]+$/i, '')
  return `/images/products/front/${base}.webp`
}

/** JPG thumbnail path for emails (public/email/products), or null. Email apps such as Outlook can't show WebP. */
export function productEmailImage(item: { sku?: string; name?: string; color?: string }): string | null {
  const path = productImage(item)
  return path ? path.replace('/images/products/front/', '/email/products/').replace(/\.webp$/, '.jpg') : null
}
