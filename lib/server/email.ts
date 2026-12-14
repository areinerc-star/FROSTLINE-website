// Order emails, sent through the store's Gmail account.
// Vercel → Settings → Environment Variables:
//   GMAIL_USER          admin.wearfrostline@gmail.com
//   GMAIL_APP_PASSWORD  a 16-character Google "App password" (not the normal Gmail password)
// Without these, nothing is sent and the order records "email not set up".

import nodemailer from 'nodemailer'
import { SITE_URL } from '@/lib/site'
import { productEmailImage } from '@/lib/product-image'
import type { StoredOrder } from './orders'

export type EmailKind = 'received' | 'payment-confirmed' | 'preparing' | 'delivered'

export interface EmailLogEntry {
  kind: EmailKind
  to: string
  ok: boolean
  at: number
  error?: string
}

export const STORE_EMAIL = 'admin.wearfrostline@gmail.com'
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

// FROSTLINE voice: ALL-CAPS hook, one short sincere paragraph, WEAR YOUR CONFIDENCE.
// Kept short on purpose: plain subjects, one image per item, no sales lines (fewer spam flags).
const COPY: Record<EmailKind, { name: string; subject: (o: StoredOrder) => string; hook: string; body: (o: StoredOrder) => string }> = {
  received: {
    name: 'Order received',
    subject: (o) => `Order ${o.id} received`,
    hook: 'ORDER RECEIVED.',
    body: (o) =>
      o.total === 0
        ? `We have your order. Your voucher covers it, so you pay nothing. We will email you when we start preparing it.`
        : `We have your order. We will check your ${esc(o.paymentMethod)} payment of ${peso(o.total)}${
            o.referenceNumber ? ` (ref ${esc(o.referenceNumber)})` : ''
          } and email you once it clears.`,
  },
  'payment-confirmed': {
    name: 'Payment confirmed',
    subject: (o) => `Payment confirmed for order ${o.id}`,
    hook: 'PAYMENT CONFIRMED.',
    body: (o) => `We matched your ${esc(o.paymentMethod)} payment of ${peso(o.total)}. Your order moves to preparation next.`,
  },
  preparing: {
    name: 'Being prepared',
    subject: (o) => `Order ${o.id} is being prepared`,
    hook: 'NOW PREPARING.',
    body: () => `We are checking and packing your gear. You will hear from us when it arrives.`,
  },
  delivered: {
    name: 'Delivered',
    subject: (o) => `Order ${o.id} delivered`,
    hook: 'DELIVERED.',
    body: () => `Your order has arrived. Show up, trust the process, keep going.`,
  },
}

export const EMAIL_TEMPLATES = (Object.keys(COPY) as EmailKind[]).map((kind) => ({ kind, name: COPY[kind].name }))

export function emailSubject(kind: EmailKind, o: StoredOrder): string {
  return COPY[kind].subject(o)
}

export function renderEmail(kind: EmailKind, o: StoredOrder): string {
  const c = COPY[kind]
  const head = "font-family:'Antonio','Anton','Arial Narrow',Arial,sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;"
  const serif = "font-family:'Times New Roman',Times,serif;"
  const rows = o.items
    .map((it) => {
      const img = productEmailImage(it)
      const details = [it.size, it.color, it.fabric].filter(Boolean).map(esc).join(' · ')
      return `<tr>
        <td width="72" style="padding:10px 12px 10px 0;vertical-align:top;border-bottom:1px solid #E5E5E5;">${
          img ? `<img src="${SITE_URL}${img}" width="60" height="80" alt="" style="display:block;width:60px;height:80px;border:0;">` : ''
        }</td>
        <td style="padding:10px 0;border-bottom:1px solid #E5E5E5;${serif}font-size:15px;color:#000;"><strong>${esc(it.name)}</strong>${
          details ? `<br><span style="font-size:13px;color:#666;">${details}</span>` : ''
        }</td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #E5E5E5;${serif}font-size:15px;color:#000;white-space:nowrap;">${peso(it.price)}</td>
      </tr>`
    })
    .join('')
  const sum = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:3px 0;${serif}font-size:14px;color:#666;">${label}</td><td align="right" style="padding:3px 0;${serif}font-size:${strong ? 17 : 14}px;color:#000;${strong ? 'font-weight:bold;' : ''}">${value}</td></tr>`

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject(o))}</title></head>
<body style="margin:0;padding:0;background:#F4F4F4;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(c.body(o).replace(/<[^>]+>/g, ''))}</div>
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F4;padding:24px 12px;"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF;">
  <tr><td style="background:#000;padding:18px 28px;">
    <img src="${SITE_URL}/FROSTLINEwhiteLOGOonly.png" alt="FROSTLINE" height="32" style="display:block;height:32px;width:auto;border:0;">
  </td></tr>
  <tr><td style="padding:28px 28px 4px;">
    <table cellpadding="0" cellspacing="0"><tr>
      <td style="padding-right:14px;vertical-align:middle;"><img src="${SITE_URL}/email/icons/${kind}.png" width="36" height="36" alt="" style="display:block;border:0;"></td>
      <td style="vertical-align:middle;"><div style="${head}font-size:12px;color:#777;letter-spacing:0.18em;">Order ${esc(o.id)}</div>
        <div style="${head}font-size:28px;line-height:1.1;color:#000;">${c.hook}</div></td>
    </tr></table>
    <p style="margin:16px 0 0;${serif}font-size:16px;line-height:1.55;color:#111;">Hi ${esc(firstName(o.customerName))},</p>
    <p style="margin:6px 0 0;${serif}font-size:16px;line-height:1.55;color:#111;">${c.body(o)}</p>
  </td></tr>
  <tr><td style="padding:18px 28px 0;">
    <table width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;">
      ${o.discount ? sum(`Voucher ${esc(o.voucherCode || '')}`, '−' + peso(o.discount)) : ''}
      ${sum('Shipping', peso(o.shipping))}
      ${sum('Total', peso(o.total), true)}
    </table>
  </td></tr>
  <tr><td style="padding:22px 28px 26px;">
    <div style="${head}font-size:18px;color:#000;">WEAR YOUR CONFIDENCE.</div>
    <p style="margin:10px 0 0;${serif}font-size:13px;line-height:1.5;color:#888;">Questions? Reply to this email. Shipping to ${esc([o.address, o.city].filter(Boolean).join(', '))}.</p>
  </td></tr>
</table>
<p style="${serif}font-size:12px;color:#999;margin:14px 0 0;">FROSTLINE PH · <a href="${SITE_URL}" style="color:#999;">wearfrostline.vercel.app</a></p>
</td></tr></table></body></html>`
}

function renderText(kind: EmailKind, o: StoredOrder): string {
  const c = COPY[kind]
  const items = o.items.map((it) => `- ${it.name}: ${peso(it.price)}`).join('\n')
  return `${c.hook}\n\nHi ${firstName(o.customerName)},\n${c.body(o)}\n\nOrder ${o.id}\n${items}\nTotal: ${peso(o.total)}\n\nWEAR YOUR CONFIDENCE.\nReply to this email with any questions.`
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
      subject: emailSubject(kind, order),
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
