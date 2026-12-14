import { NextResponse } from 'next/server'
import { kvConfigured } from '@/lib/server/kv'
import { deleteOrder, getOrder, isAdmin, listOrders, saveOrder, type OrderStatus } from '@/lib/server/orders'
import { consumeVoucher, findVoucher } from '@/lib/server/vouchers'
import { sendOrderEmail, type EmailKind } from '@/lib/server/email'

export const dynamic = 'force-dynamic'

const STATUSES: OrderStatus[] = ['Processing', 'Preparing Shipment', 'Delivered']

function guard(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ success: false, error: 'Wrong admin password.' }, { status: 401 })
  if (!kvConfigured()) {
    return NextResponse.json({ success: false, error: 'The order database is not connected yet.' }, { status: 503 })
  }
  return null
}

// GET → all orders saved on the server (newest first). Requires the x-admin-password header.
export async function GET(req: Request) {
  const denied = guard(req)
  if (denied) return denied
  try {
    return NextResponse.json({ success: true, orders: await listOrders() })
  } catch (error) {
    console.error('Admin orders error:', error)
    return NextResponse.json({ success: false, error: 'Could not load orders.' }, { status: 500 })
  }
}

// PATCH { id, status, verifyPayment? } → update an order. Verifying payment marks its voucher as used.
export async function PATCH(req: Request) {
  const denied = guard(req)
  if (denied) return denied
  try {
    const { id, status, verifyPayment, resend } = await req.json()
    let emailKind: EmailKind | null = null
    const order = typeof id === 'string' ? await getOrder(id) : null
    if (!order) return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 })
    if (!STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: 'Unknown status.' }, { status: 400 })
    }

    const requiresPayment = order.total > 0 && !order.paymentVerified
    if (requiresPayment && status !== 'Processing') {
      return NextResponse.json(
        { success: false, error: 'Confirm receipt of payment before preparing or shipping this order.' },
        { status: 409 }
      )
    }

    if (status === 'Processing' && verifyPayment === true && requiresPayment) {
      const voucher = order.voucherCode ? findVoucher(order.voucherCode) : undefined
      if (voucher && !(await consumeVoucher(voucher, order.id))) {
        return NextResponse.json(
          {
            success: false,
            error: `Voucher ${voucher.code} was already used by another order (this order's hold expired). Collect the ₱${order.discount} difference before shipping.`,
          },
          { status: 409 }
        )
      }
      order.paymentVerified = true
      emailKind = 'payment-confirmed'
    }
    if (status !== order.status) {
      if (status === 'Preparing Shipment') emailKind = 'preparing'
      if (status === 'Delivered') emailKind = 'delivered'
    }
    order.status = status
    // resend: true re-sends the latest update email (used when an earlier send failed).
    if (!emailKind && resend === true) emailKind = latestKind(order)
    if (emailKind) order.emails = [...(order.emails ?? []), await sendOrderEmail(emailKind, order)]
    await saveOrder(order)
    return NextResponse.json({ success: true, order })
  } catch (error) {
    console.error('Admin order update error:', error)
    return NextResponse.json({ success: false, error: 'Could not update the order.' }, { status: 500 })
  }
}

// DELETE { id } → removes the order permanently. /admin asks for confirmation first.
export async function DELETE(req: Request) {
  const denied = guard(req)
  if (denied) return denied
  try {
    const { id } = await req.json()
    if (typeof id !== 'string' || !/^FRL-\d{6}$/.test(id)) {
      return NextResponse.json({ success: false, error: 'Unknown order.' }, { status: 400 })
    }
    if (!(await deleteOrder(id))) return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 })
    return NextResponse.json({ success: true, id })
  } catch (error) {
    console.error('Admin order delete error:', error)
    return NextResponse.json({ success: false, error: 'Could not delete the order.' }, { status: 500 })
  }
}

function latestKind(order: { status: OrderStatus; paymentVerified: boolean; total: number }): EmailKind {
  if (order.status === 'Delivered') return 'delivered'
  if (order.status === 'Preparing Shipment') return 'preparing'
  if (order.paymentVerified && order.total > 0) return 'payment-confirmed'
  return 'received'
}
