// FROSTLINE shipping — one file to change when J&T changes its prices.
// Used by checkout (browser) and by the server, which always recalculates the fee itself.

/** 'jt' = J&T rate card by delivery area and parcel weight. 'flat' = one fee everywhere. */
export const SHIPPING_MODE: 'jt' | 'flat' = 'jt'
export const FLAT_FEE = 150

export type ShippingZone = 'metro-manila' | 'luzon' | 'visayas' | 'mindanao'

export const ZONES: { id: ShippingZone; label: string; hint: string }[] = [
  { id: 'metro-manila', label: 'Metro Manila', hint: 'NCR cities' },
  { id: 'luzon', label: 'Luzon (outside Metro Manila)', hint: 'incl. Bicol, Mindoro, Palawan' },
  { id: 'visayas', label: 'Visayas', hint: 'Cebu, Iloilo, Bacolod, Leyte, Bohol…' },
  { id: 'mindanao', label: 'Mindanao', hint: 'Davao, CDO, Zamboanga, GenSan…' },
]

// J&T Express published rates for parcels sent FROM Metro Manila (rate card as of Jan 2024).
// Confirm with your J&T branch or J&T VIP account and update these numbers when they change.
// Weight brackets (grams, inclusive upper limit) → fee per zone, in pesos.
const BRACKETS = [500, 1000, 3000, 4000, 5000, 6000]
const JT_RATES: Record<ShippingZone, number[]> = {
  'metro-manila': [85, 115, 155, 225, 305, 455],
  luzon: [95, 165, 190, 280, 370, 465],
  visayas: [100, 180, 200, 300, 400, 500],
  mindanao: [105, 195, 220, 330, 440, 550],
}

// Estimated packed weight per piece (grams). Weigh one of each and correct these.
const PACKAGING_G = 80 // pouch + label, once per parcel
const ITEM_WEIGHT_G: [RegExp, number][] = [
  [/speed ?suit/i, 260],
  [/warmer|long ?sleeve|hood/i, 300],
  [/polo|chino/i, 250],
  [/t-?shirt|tee/i, 200],
  [/cycling|short/i, 170],
  [/midriff|crop/i, 120],
  [/singlet|tank/i, 140],
]
const DEFAULT_ITEM_G = 220

export function itemWeight(name: string): number {
  return ITEM_WEIGHT_G.find(([re]) => re.test(name))?.[1] ?? DEFAULT_ITEM_G
}

export function parcelWeight(items: { name: string }[]): number {
  return items.length ? PACKAGING_G + items.reduce((g, it) => g + itemWeight(it.name), 0) : 0
}

export const isZone = (v: unknown): v is ShippingZone => ZONES.some((z) => z.id === v)

/** Shipping fee in pesos, or null when the delivery area is still unknown (J&T mode). */
export function shippingFee(items: { name: string }[], zone: ShippingZone | null | undefined): number | null {
  if (items.length === 0) return 0
  if (SHIPPING_MODE === 'flat') return FLAT_FEE
  if (!zone) return null
  const grams = parcelWeight(items)
  const rates = JT_RATES[zone]
  const i = BRACKETS.findIndex((max) => grams <= max)
  if (i !== -1) return rates[i]
  // Over 6 kg: top bracket plus the 5→6 kg step for every extra kg (J&T quotes these case by case).
  const step = rates[rates.length - 1] - rates[rates.length - 2]
  return rates[rates.length - 1] + Math.ceil((grams - 6000) / 1000) * step
}

/** Best guess of the zone from a Philippine postal code. 5000–5999 mixes Visayas and Luzon islands, so no guess there. */
export function zoneFromPostalCode(code: string): ShippingZone | null {
  const n = Number(code.trim())
  if (!/^\d{4}$/.test(code.trim())) return null
  if (n >= 1000 && n <= 1849) return 'metro-manila' // 1850+ is Rizal (Antipolo, Cainta, Taytay…)
  if (n >= 1850 && n <= 4999) return 'luzon'
  if (n >= 6000 && n <= 6999) return 'visayas'
  if (n >= 7000 && n <= 9999) return 'mindanao'
  return null
}

export const zoneLabel = (zone?: string | null) => ZONES.find((z) => z.id === zone)?.label ?? ''
