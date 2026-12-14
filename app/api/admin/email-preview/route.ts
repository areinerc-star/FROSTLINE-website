import { NextResponse } from 'next/server'
import { getOrder, isAdmin } from '@/lib/server/orders'
import { SITE_URL } from '@/lib/site'
import { EMAIL_TEMPLATES, emailSubject, renderEmail, type EmailKind } from '@/lib/server/email'

export const dynamic = 'force-dynamic'

// GET ?id=FRL-123456&kind=received → { subject, html } of that email for that order, exactly as sent.
export async function GET(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Wrong admin password.' }, { status: 401 })
  const url = new URL(req.url)
  const kind = url.searchParams.get('kind') as EmailKind
  if (!EMAIL_TEMPLATES.some((t) => t.kind === kind)) {
    return NextResponse.json({ success: false, error: 'Unknown email template.' }, { status: 400 })
  }
  const order = await getOrder(url.searchParams.get('id') || '')
  if (!order) return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 })
  // Load pictures from this deployment so the preview also works before going live.
  const html = renderEmail(kind, order).split(SITE_URL).join(url.origin)
  return NextResponse.json({ success: true, subject: emailSubject(kind, order), html })
}
