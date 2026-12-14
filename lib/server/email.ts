// Order emails, sent through the store's Gmail account.
// Vercel → Settings → Environment Variables:
//   GMAIL_USER          admin.wearfrostline@gmail.com
//   GMAIL_APP_PASSWORD  a 16-character Google "App password" (not the normal Gmail password)
// Without these, nothing is sent and the order records "email not set up".

import nodemailer from 'nodemailer'
import { SITE_URL, INSTAGRAM_URL } from '@/lib/site'
import type { StoredOrder } from './orders'

export type EmailKind = 'received' | 'payment-confirmed' | 'preparing' | 'delivered'

export interface EmailLogEntry {
  kind: EmailKind
  to: string
  ok: boolean
  at: number
  error?: string
}

const STORE_EMAIL = 'admin.wearfrostline@gmail.com'
const GMAIL_USER = process.env.GMAIL_USER || ''
const GMAIL_APP_PASSWORD = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')

export const emailConfigured = () => Boolean(GMAIL_USER && GMAIL_APP_PASSWORD)

let transport: nodemailer.Transporter | null = null
function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
    })
  }
  return transport
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const peso = (n: number) => '₱' + n.toLocaleString('en-PH')
const firstName = (name: string) => (name.trim().split(/\s+/)[0] || 'there')

// Hook line, body copy and closer follow the FROSTLINE voice guide.
const COPY: Record<EmailKind, { subject: (o: StoredOrder) => string; hook: string; body: (o: StoredOrder) => string }> = {
  received: {
    subject: (o) => `Order ${o.id} received — FROSTLINE`,
    hook: 'YOUR ORDER IS IN.',
    body: (o) =>
      o.total === 0
        ? `Your voucher covers this order in full, so there is nothing to pay. We will email you again when your gear is being prepared.`
        : `We have your order. Next, we match your ${esc(o.paymentMethod)} payment of ${peso(o.total)}${
            o.referenceNumber ? ` (reference ${esc(o.referenceNumber)})` : ''
          } with our account. Once it is confirmed, you will hear from us again.`,
  },
  'payment-confirmed': {
    subject: (o) => `Payment confirmed for order ${o.id} — FROSTLINE`,
    hook: 'PAYMENT CONFIRMED.',
    body: (o) => `We received your ${esc(o.paymentMethod)} payment of ${peso(o.total)}. Your order is now in line to be prepared.`,
  },
  preparing: {
    subject: (o) => `Order ${o.id} is being prepared — FROSTLINE`,
    hook: 'YOUR GEAR IS BEING PREPARED.',
    body: () => `Every piece is checked before it leaves us. We will email you once it has shipped and arrived.`,
  },
  delivered: {
    subject: (o) => `Order ${o.id} has been delivered — FROSTLINE`,
    hook: 'IT HAS ARRIVED.',
    body: () => `Your order is marked as delivered. Now the work is yours. Show up, trust the process, and keep going.`,
  },
}

function renderEmail(kind: EmailKind, o: StoredOrder): string {
  const c = COPY[kind]
  const headline = "font-family:'Antonio','Anton','Arial Narrow',Arial,sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;"
  const serif = "font-family:'Times New Roman',Times,serif;"
  const rows = o.items
    .map((it) => {
      const details = [it.size && `Size ${esc(it.size)}`, it.color && esc(it.color), it.fabric && esc(it.fabric)].filter(Boolean).join(' · ')
      return `<tr>
        <td style="padding:12px 0;border-bottom:1px solid #DDDDDD;${serif}font-size:16px;color:#000000;">${esc(it.name)}${
          details ? `<br><span style="font-size:13px;color:#555555;">${details}</span>` : ''
        }</td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid #DDDDDD;${serif}font-size:16px;color:#000000;white-space:nowrap;">${peso(it.price)}</td>
      </tr>`
    })
    .join('')
  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;${serif}font-size:15px;color:#555555;">${label}</td><td align="right" style="padding:4px 0;${serif}font-size:${
      strong ? 18 : 15
    }px;color:#000000;${strong ? 'font-weight:bold;' : ''}">${value}</td></tr>`

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject(o))}</title></head>
<body style="margin:0;padding:0;background:#F2F2F2;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F2F2F2;padding:32px 12px;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;">
  <tr><td style="background:#000000;padding:28px 32px;" align="center">
    <img src="${SITE_URL}/FROSTLINEwhiteLOGOonly.png" alt="FROSTLINE" height="48" style="display:block;height:48px;width:auto;border:0;">
  </td></tr>
  <tr><td style="padding:36px 32px 8px;">
    <p style="margin:0 0 6px;${headline}font-size:12px;color:#777777;letter-spacing:0.2em;">Order ${esc(o.id)} · ${esc(o.date)}</p>
    <h1 style="margin:0;${headline}font-size:34px;line-height:1.1;color:#000000;">${c.hook}</h1>
    <p style="margin:18px 0 0;${serif}font-size:17px;line-height:1.6;color:#111111;">${esc(firstName(o.customerName))},</p>
    <p style="margin:8px 0 0;${serif}font-size:17px;line-height:1.6;color:#111111;">${c.body(o)}</p>
  </td></tr>
  <tr><td style="padding:24px 32px 0;">
    <table width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
      ${line('Subtotal', peso(o.subtotal))}
      ${line('Shipping', peso(o.shipping))}
      ${o.discount ? line(`Voucher ${esc(o.voucherCode || '')}`, '−' + peso(o.discount)) : ''}
      ${line('Total', peso(o.total), true)}
      ${line('Payment', esc(o.paymentMethod))}
    </table>
  </td></tr>
  <tr><td style="padding:24px 32px 0;${serif}font-size:15px;line-height:1.6;color:#555555;">
    Shipping to: ${esc([o.address, o.city, o.postalCode].filter(Boolean).join(', '))}
  </td></tr>
  <tr><td style="padding:32px 32px 36px;">
    <p style="margin:0;${headline}font-size:22px;color:#000000;">WEAR YOUR CONFIDENCE.</p>
    <p style="margin:14px 0 0;${serif}font-size:14px;line-height:1.6;color:#777777;">
      Questions? Reply to this email or write to <a href="mailto:${STORE_EMAIL}" style="color:#000000;">${STORE_EMAIL}</a>.
      <br><a href="${SITE_URL}" style="color:#000000;">wearfrostline.vercel.app</a> · <a href="${INSTAGRAM_URL}" style="color:#000000;">Instagram</a>
    </p>
  </td></tr>
</table>
</td></tr></table></body></html>`
}

function renderText(kind: EmailKind, o: StoredOrder): string {
  const c = COPY[kind]
  const items = o.items.map((it) => `- ${it.name}: ${peso(it.price)}`).join('\n')
  return `${c.hook}\n\n${firstName(o.customerName)},\n${c.body(o).replace(/<[^>]+>/g, '')}\n\nOrder ${o.id}\n${items}\nTotal: ${peso(o.total)} (${o.paymentMethod})\n\nWEAR YOUR CONFIDENCE.\n${STORE_EMAIL}`
}

/** Sends one order email to the customer. Never throws: the result is logged on the order. */
export async function sendOrderEmail(kind: EmailKind, order: StoredOrder): Promise<EmailLogEntry> {
  const entry: EmailLogEntry = { kind, to: order.customerEmail, ok: false, at: Date.now() }
  if (!emailConfigured()) return { ...entry, error: 'Email is not set up (GMAIL_USER / GMAIL_APP_PASSWORD missing).' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.customerEmail)) return { ...entry, error: 'Customer email address looks invalid.' }
  try {
    await getTransport().sendMail({
      from: `FROSTLINE PH <${GMAIL_USER}>`,
      replyTo: STORE_EMAIL,
      to: order.customerEmail,
      subject: COPY[kind].subject(order),
      html: renderEmail(kind, order),
      text: renderText(kind, order),
    })
    return { ...entry, ok: true }
  } catch (err) {
    console.error(`Order email (${kind}) failed for ${order.id}:`, err)
    return { ...entry, error: err instanceof Error ? err.message.slice(0, 200) : 'Send failed' }
  }
}

/** Tells the store a new order came in. */
export async function sendNewOrderAlert(order: StoredOrder): Promise<void> {
  if (!emailConfigured()) return
  const items = order.items.map((it) => `- ${it.name}${it.size ? ` (${it.size})` : ''}: ${peso(it.price)}`).join('\n')
  try {
    await getTransport().sendMail({
      from: `FROSTLINE Orders <${GMAIL_USER}>`,
      to: STORE_EMAIL,
      replyTo: order.customerEmail || undefined,
      subject: `New order ${order.id} — ${peso(order.total)} via ${order.paymentMethod}`,
      text: `New order ${order.id}\n\n${order.customerName} <${order.customerEmail}>\n${order.address}, ${order.city} ${order.postalCode}\n\n${items}\n\nTotal: ${peso(order.total)}\nPayment: ${order.paymentMethod}${
        order.referenceNumber ? `\nReference: ${order.referenceNumber}` : ''
      }${order.voucherCode ? `\nVoucher: ${order.voucherCode}` : ''}\n\nConfirm the payment at ${SITE_URL}/admin`,
    })
  } catch (err) {
    console.error(`New order alert failed for ${order.id}:`, err)
  }
}
