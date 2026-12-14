'use client'

import { useEffect, useMemo, useState } from 'react'
import type { OrderRecord } from './account-modal'
import s from './admin-dashboard.module.css'

type Status = OrderRecord['status']

export interface AdminEmailLog {
  kind: 'received' | 'payment-confirmed' | 'preparing' | 'delivered'
  to: string
  ok: boolean
  at: number
  error?: string
}

export interface AdminOrderRecord extends OrderRecord {
  items: (OrderRecord['items'][number] & { size?: string; color?: string; fabric?: string })[]
  customerName: string
  customerEmail: string
  address: string
  city: string
  postalCode?: string
  createdAt?: number
  referenceNumber?: string
  voucherCode?: string
  discount?: number
  paymentVerified?: boolean
  emails?: AdminEmailLog[]
}

export interface UpdateResult {
  ok: boolean
  error?: string
  order?: AdminOrderRecord
}

interface AdminDashboardProps {
  orders: AdminOrderRecord[]
  error?: string
  onUpdate: (orderId: string, status: Status, opts?: { resend?: boolean }) => Promise<UpdateResult>
}

type Filter = 'all' | 'awaiting' | 'to-prepare' | 'preparing' | 'delivered'

const peso = (n: number) => '₱' + n.toLocaleString('en-PH')
const needsPayment = (o: AdminOrderRecord) => o.total > 0 && o.paymentVerified !== true
const createdAt = (o: AdminOrderRecord) => o.createdAt ?? (Date.parse(o.date) || 0)

const EMAIL_NAMES: Record<AdminEmailLog['kind'], string> = {
  received: 'order received',
  'payment-confirmed': 'payment confirmed',
  preparing: 'being prepared',
  delivered: 'delivered',
}

function filterOf(o: AdminOrderRecord): Exclude<Filter, 'all'> {
  if (needsPayment(o)) return 'awaiting'
  if (o.status === 'Delivered') return 'delivered'
  if (o.status === 'Preparing Shipment') return 'preparing'
  return 'to-prepare'
}

export function AdminDashboard({ orders, error, onUpdate }: AdminDashboardProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [oldestFirst, setOldestFirst] = useState(false)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<{ head: string; body: string } | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(t)
  }, [toast])

  const firstOrderId = useMemo(
    () => [...orders].sort((a, b) => createdAt(a) - createdAt(b))[0]?.id,
    [orders]
  )

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: orders.length, awaiting: 0, 'to-prepare': 0, preparing: 0, delivered: 0 }
    for (const o of orders) c[filterOf(o)]++
    return c
  }, [orders])

  const confirmedRevenue = orders.filter((o) => !needsPayment(o)).reduce((sum, o) => sum + o.total, 0)
  const awaitingAmount = orders.filter(needsPayment).reduce((sum, o) => sum + o.total, 0)
  const toShip = counts['to-prepare'] + counts.preparing

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders
      .filter((o) => filter === 'all' || filterOf(o) === filter)
      .filter(
        (o) =>
          !q ||
          [o.id, o.customerName, o.customerEmail, o.referenceNumber, o.city].some((v) => v?.toLowerCase().includes(q))
      )
      .sort((a, b) => (oldestFirst ? createdAt(a) - createdAt(b) : createdAt(b) - createdAt(a)))
  }, [orders, filter, query, oldestFirst])

  const act = async (o: AdminOrderRecord, status: Status, resend = false) => {
    setBusy(o.id)
    const res = await onUpdate(o.id, status, { resend })
    setBusy(null)
    if (!res.ok) {
      setToast({ head: 'Not saved', body: res.error || 'Something went wrong. Try again.' })
      return
    }
    const before = o.emails?.length ?? 0
    const latest = res.order?.emails && res.order.emails.length > before ? res.order.emails[res.order.emails.length - 1] : null
    if (!latest) setToast({ head: 'Saved', body: `Order ${o.id} updated.` })
    else if (latest.ok) setToast({ head: 'Saved · email sent', body: `${o.customerName || 'The customer'} was emailed at ${latest.to}.` })
    else setToast({ head: 'Saved · email NOT sent', body: latest.error || 'The email could not be sent.' })
  }

  const tabs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'awaiting', label: 'Awaiting payment' },
    { id: 'to-prepare', label: 'To prepare' },
    { id: 'preparing', label: 'Preparing' },
    { id: 'delivered', label: 'Delivered' },
  ]

  return (
    <div className={s.root}>
      <header className={s.header}>
        <div className={s.titleRow}>
          <img src="/FROSTLINEwhiteLOGOonly.png" alt="" className={s.mark} />
          <div>
            <div className={s.eyebrow}>FROSTLINE PH · Merchant portal</div>
            <h1 className={s.title}>Orders</h1>
          </div>
        </div>
        <p className={s.headerNote}>Confirm every payment before a single piece is prepared.</p>
      </header>

      <section className={s.stats} aria-label="Summary">
        <div className={s.stat}>
          <div className={s.eyebrow}>Orders</div>
          <div className={s.statValue}>{orders.length}</div>
          <div className={s.statSub}>{counts.delivered} delivered</div>
        </div>
        <div className={s.stat}>
          <div className={s.eyebrow}>Confirmed revenue</div>
          <div className={s.statValue}>{peso(confirmedRevenue)}</div>
          <div className={s.statSub}>paid and verified</div>
        </div>
        <div className={`${s.stat} ${counts.awaiting > 0 ? s.statAlert : ''}`}>
          <div className={s.eyebrow}>Awaiting payment</div>
          <div className={s.statValue}>{counts.awaiting}</div>
          <div className={s.statSub}>{counts.awaiting > 0 ? `${peso(awaitingAmount)} to check` : 'nothing to check'}</div>
        </div>
        <div className={s.stat}>
          <div className={s.eyebrow}>To ship</div>
          <div className={s.statValue}>{toShip}</div>
          <div className={s.statSub}>{counts.preparing} being prepared</div>
        </div>
      </section>

      <div className={s.toolbar}>
        <div className={s.tabs} role="tablist" aria-label="Filter orders">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={filter === t.id}
              className={`${s.tab} ${filter === t.id ? s.tabActive : ''}`}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
              <span className={s.count}>{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className={s.tools}>
          <input
            className={s.search}
            type="search"
            placeholder="Search name, email, order, ref"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search orders"
          />
          <div className={s.sort} role="group" aria-label="Sort">
            <button aria-pressed={!oldestFirst} onClick={() => setOldestFirst(false)}>Newest</button>
            <button aria-pressed={oldestFirst} onClick={() => setOldestFirst(true)}>Oldest</button>
          </div>
        </div>
      </div>

      {error && <p role="alert" className={s.alert}>{error}</p>}

      <div className={s.list}>
        {visible.length === 0 ? (
          <div className={s.empty}>{orders.length === 0 ? 'No orders yet.' : 'No orders match this view.'}</div>
        ) : (
          visible.map((o) => (
            <OrderRow
              key={o.id}
              order={o}
              isFirst={o.id === firstOrderId}
              busy={busy === o.id}
              onAct={(status, resend) => act(o, status, resend)}
            />
          ))
        )}
      </div>

      {toast && (
        <div className={s.toast} role="status">
          <div className={s.toastHead}>{toast.head}</div>
          {toast.body}
        </div>
      )}
    </div>
  )
}

function OrderRow({
  order: o,
  isFirst,
  busy,
  onAct,
}: {
  order: AdminOrderRecord
  isFirst: boolean
  busy: boolean
  onAct: (status: Status, resend?: boolean) => void
}) {
  const unpaid = needsPayment(o)
  const paidStepDone = !unpaid
  const steps = [
    { label: 'Placed', done: true },
    { label: o.total === 0 ? 'Voucher — no payment' : 'Payment confirmed', done: paidStepDone },
    { label: 'Preparing', done: o.status === 'Preparing Shipment' || o.status === 'Delivered' },
    { label: 'Delivered', done: o.status === 'Delivered' },
  ]
  const nowIndex = steps.findIndex((st) => !st.done)

  const next: { label: string; status: Status } | null = unpaid
    ? { label: `Confirm ${peso(o.total)} received`, status: 'Processing' }
    : o.status === 'Processing'
      ? { label: 'Start preparing', status: 'Preparing Shipment' }
      : o.status === 'Preparing Shipment'
        ? { label: 'Mark delivered', status: 'Delivered' }
        : null

  const lastEmail = o.emails?.[o.emails.length - 1]

  return (
    <article className={`${s.order} ${unpaid ? s.orderNeedsPay : ''}`} aria-label={`Order ${o.id}`}>
      <div>
        <div className={s.orderId}>#{o.id}</div>
        <div className={s.orderDate}>{o.date}</div>
        {isFirst && <span className={s.firstBadge}>First order</span>}
        <ol className={s.track}>
          {steps.map((st, i) => (
            <li key={st.label} className={`${s.step} ${st.done ? s.stepDone : ''} ${i === nowIndex ? s.stepNow : ''}`}>
              <span className={s.dot} aria-hidden="true" />
              <span>
                {st.label}
                <span className="sr-only">{st.done ? ' (done)' : i === nowIndex ? ' (next)' : ''}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <span className={s.label}>Customer</span>
        <div className={s.name}>{o.customerName || 'No name given'}</div>
        <div className={s.subtle}>{o.customerEmail || 'No email given'}</div>
        <div className={s.subtle}>{[o.address, o.city, o.postalCode].filter(Boolean).join(', ')}</div>

        <ul className={s.items}>
          {o.items?.length ? (
            o.items.map((it, i) => (
              <li key={i} className={s.item}>
                <span>
                  {it.name}
                  <span className={s.itemMeta}>
                    {[it.size && ` · ${it.size}`, it.color && ` · ${it.color}`, it.fabric && ` · ${it.fabric}`].filter(Boolean).join('')}
                  </span>
                </span>
                <span>{peso(it.price)}</span>
              </li>
            ))
          ) : (
            <li className={s.item}><span className={s.missing}>No item details saved.</span></li>
          )}
        </ul>
      </div>

      <div className={s.payBlock}>
        <div>
          <span className={s.label}>Total</span>
          <div className={s.total}>{peso(o.total)}</div>
          {o.voucherCode && (
            <div className={s.subtle}>
              Voucher {o.voucherCode} · −{peso(o.discount ?? 0)}
            </div>
          )}
        </div>
        <div>
          <span className={s.label}>Payment</span>
          <div>{o.total === 0 ? 'Covered by voucher' : o.paymentMethod}</div>
          {o.total > 0 &&
            (o.referenceNumber ? <span className={s.ref}>Ref {o.referenceNumber}</span> : <div className={s.missing}>No reference given</div>)}
        </div>
        <div className={s.emailLine}>
          <span className={s.label} style={{ margin: 0 }}>Email</span>
          {!lastEmail ? (
            <span>none sent yet</span>
          ) : lastEmail.ok ? (
            <span>“{EMAIL_NAMES[lastEmail.kind]}” sent {new Date(lastEmail.at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}</span>
          ) : (
            <span className={s.emailBad} title={lastEmail.error}>
              “{EMAIL_NAMES[lastEmail.kind]}” not sent{lastEmail.error?.includes('not set up') ? ' — email not set up' : ''}
            </span>
          )}
        </div>
        <div className={s.actions}>
          {next ? (
            <button className={s.primary} disabled={busy} onClick={() => onAct(next.status)}>
              {busy ? 'Saving…' : next.label}
            </button>
          ) : (
            <span className={s.done}>Complete</span>
          )}
          {o.customerEmail && (
            <button className={s.secondary} disabled={busy} onClick={() => onAct(o.status, true)} title="Send the latest status email again">
              {lastEmail && !lastEmail.ok ? 'Retry email' : 'Resend email'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
