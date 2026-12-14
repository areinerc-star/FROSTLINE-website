import { FROSTLINE_PRODUCTS } from '@/lib/catalog'
import { INSTAGRAM_URL, SITE_URL } from '@/lib/site'

// JSON-LD for Google: who the brand is, and the products with their prices in PHP.
export function StructuredData() {
  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'FROSTLINE PH',
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/FROSTLINE_Website_Logo_black.png`,
    email: 'admin.wearfrostline@gmail.com',
    slogan: 'Wear Your Confidence',
    sameAs: [INSTAGRAM_URL],
  }

  const products = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'FROSTLINE products',
    itemListElement: FROSTLINE_PRODUCTS.filter((p) => !p.isTest).map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: p.name,
        sku: p.sku,
        description: p.description,
        image: [`${SITE_URL}${p.flatImg}`, `${SITE_URL}${p.lifestyleImg}`],
        brand: { '@type': 'Brand', name: 'FROSTLINE' },
        url: `${SITE_URL}/?product=${encodeURIComponent(p.sku)}`,
        offers: {
          '@type': 'Offer',
          price: p.price.toFixed(2),
          priceCurrency: 'PHP',
          url: `${SITE_URL}/?product=${encodeURIComponent(p.sku)}`,
        },
      },
    })),
  }

  const json = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c')
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(organization) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json(products) }} />
    </>
  )
}
