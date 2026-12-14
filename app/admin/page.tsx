'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AdminDashboard, type AdminOrderRecord, type UpdateResult } from '@/components/admin-dashboard'
import type { OrderRecord } from '@/components/account-modal'

const head = "var(--font-antonio), 'Anton', 'Arial Narrow', sans-serif"
const body = "'Times New Roman', Times, serif"

export default function AdminPage() {
  const [orders, setOrders] = useState<AdminOrderRecord[]>([])
  // Admin password (ADMIN_PASSWORD on Vercel). Kept in memory only — never saved in the browser.
  const [password, setPassword] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const loadOrders = async (pw: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/orders', { headers: { 'x-admin-password': pw }, cache: 'no-store' })
      const data = await res.json()
      if (!data.success) {
        setError(data.error || 'Could not load orders.')
        setSignedIn(false)
        return
      }
      setOrders(data.orders)
      setSignedIn(true)
    } catch {
      setError('Could not reach the server.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = async (
    orderId: string,
    status: OrderRecord['status'],
    opts?: { resend?: boolean }
  ): Promise<UpdateResult> => {
    const resend = opts?.resend === true
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        // Only the "Confirm payment" action verifies payment; a resend never does.
        body: JSON.stringify({ id: orderId, status, verifyPayment: !resend && status === 'Processing', resend }),
      })
      const data = await res.json()
      if (!data.success) return { ok: false, error: data.error || 'Could not update the order.' }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)))
      return { ok: true, order: data.order }
    } catch {
      return { ok: false, error: 'Could not reach the server.' }
    }
  }

  const handleDelete = async (orderId: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ id: orderId }),
      })
      const data = await res.json()
      if (!data.success) return { ok: false, error: data.error || 'Could not delete the order.' }
      setOrders((prev) => prev.filter((o) => o.id !== orderId))
      return { ok: true }
    } catch {
      return { ok: false, error: 'Could not reach the server.' }
    }
  }

  const handlePreview = async (orderId: string, kind: string) => {
    try {
      const res = await fetch(`/api/admin/email-preview?id=${encodeURIComponent(orderId)}&kind=${encodeURIComponent(kind)}`, {
        headers: { 'x-admin-password': password },
        cache: 'no-store',
      })
      const data = await res.json()
      return data.success ? { subject: data.subject, html: data.html } : { error: data.error || 'Could not load the email.' }
    } catch {
      return { error: 'Could not reach the server.' }
    }
  }

  return (
    <div style={{ background: '#000000', minHeight: '100vh', color: '#FFFFFF', padding: 'clamp(1.25rem, 4vw, 3rem)', fontFamily: body }}>
      <div style={{ maxWidth: '1180px', margin: '0 auto' }}>
        <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', fontFamily: head, letterSpacing: '0.16em', textTransform: 'uppercase', fontSize: '0.85rem' }}>
          <Link href="/" style={{ color: '#FFFFFF', textDecoration: 'none' }}>← Back to store</Link>
          {signedIn && (
            <button
              onClick={() => {
                setSignedIn(false)
                setPassword('')
                setOrders([])
              }}
              style={{ background: 'none', border: 'none', color: '#9A9A9A', cursor: 'pointer', fontFamily: head, letterSpacing: '0.16em', textTransform: 'uppercase', fontSize: '0.85rem' }}
            >
              Sign out
            </button>
          )}
        </nav>

        {!signedIn ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              loadOrders(password)
            }}
            style={{ maxWidth: '380px', margin: '6vh auto 0', display: 'grid', gap: '0.9rem' }}
          >
            <img src="/FROSTLINEwhiteLOGOonly.png" alt="FROSTLINE" style={{ height: '64px', width: 'auto', justifySelf: 'start' }} />
            <h1 style={{ fontFamily: head, fontWeight: 700, fontSize: '3rem', lineHeight: 0.95, textTransform: 'uppercase', margin: '0.5rem 0 0' }}>
              Merchant portal
            </h1>
            <p style={{ color: '#9A9A9A', fontSize: '1.05rem', margin: 0 }}>Orders, payments and delivery for FROSTLINE PH.</p>
            {error && (
              <div role="alert" style={{ border: '1px solid #FFFFFF', padding: '0.8rem 0.9rem', fontSize: '1rem' }}>
                {error}
              </div>
            )}
            <label htmlFor="adminPassword" style={{ fontFamily: head, fontSize: '0.8rem', letterSpacing: '0.2em', textTransform: 'uppercase', color: '#9A9A9A', marginTop: '0.75rem' }}>
              Admin password
            </label>
            <input
              id="adminPassword"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ background: '#0B0B0B', border: '1px solid #4A4A4A', color: '#FFFFFF', padding: '0.8rem 0.9rem', fontSize: '1rem', fontFamily: body }}
            />
            <button
              type="submit"
              disabled={loading}
              style={{ background: '#FFFFFF', color: '#000000', border: 'none', padding: '0.9rem', fontFamily: head, fontSize: '1rem', letterSpacing: '0.16em', textTransform: 'uppercase', cursor: 'pointer' }}
            >
              {loading ? 'Opening…' : 'Sign in'}
            </button>
          </form>
        ) : (
          <AdminDashboard orders={orders} error={error} onUpdate={handleUpdate} onPreview={handlePreview} onDelete={handleDelete} />
        )}
      </div>
    </div>
  )
}
