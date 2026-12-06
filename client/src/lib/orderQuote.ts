import { useCallback, useEffect, useMemo, useState } from 'react'
import { ordersApi } from './endpoints'
import { toNumber } from './format'
import type { CartItem } from '../context/CartContext'
import type { OrderType } from './types'
import { addDays, groupTotal, isoDate, type InvoiceGroup } from '../pages/Checkout/checkoutMath'

/** قواعد الباك: التأمين 25% من رسوم الإيجار، والكوبون يخصم من رسوم الإيجار بس */
export const DEPOSIT_RATE = 0.25

/** رد POST /orders/quote */
export interface Quote {
  rental_fee: number
  security_deposit_total: number
  discount_amount: number
  total_amount: number
}

const num = (v: unknown) => toNumber((v ?? 0) as string | number)

function parseQuote(raw: unknown): Quote | null {
  const r = raw as Record<string, unknown> | null
  if (!r || r.total_amount == null) return null
  return {
    rental_fee: num(r.rental_fee),
    security_deposit_total: num(r.security_deposit_total),
    discount_amount: num(r.discount_amount),
    total_amount: num(r.total_amount),
  }
}

/** تقدير محلي بنفس معادلات الباك (بيُستعمل لحد ما يوصل رد الـ quote أو إذا فشل) */
export function estimateRental(items: CartItem[], discount = 0): Quote {
  const fee = groupTotal(items)
  const deposit = Math.round(fee * DEPOSIT_RATE)
  return { rental_fee: fee, security_deposit_total: deposit, discount_amount: discount, total_amount: fee + deposit - discount }
}

function bodyFor(g: InvoiceGroup, couponCode: string | undefined, withCoupon: boolean) {
  const today = isoDate(new Date())
  return {
    order_type: g.mode as OrderType,
    ...(withCoupon && couponCode ? { coupon_code: couponCode } : {}),
    items: g.items.map((i) => {
      if (g.mode !== 'RENTAL') return { game_id: i.gameId, quantity: i.quantity }
      const start = i.deliveryDate || today
      return {
        game_id: i.gameId,
        quantity: i.quantity,
        rental_duration: i.days,
        requested_start_date: start,
        requested_end_date: addDays(start, i.days),
      }
    }),
  }
}

/**
 * يسأل الباك (POST /orders/quote) عن مبالغ كل فاتورة: للإيجار رسوم الإيجار والتأمين والخصم والمجموع،
 * وللشراء سعر الألعاب الحالي × الكمية (بلا تأمين، والكوبون منحطّه على أول فاتورة إيجار بس).
 * الرد كمان بيتأكد من المخزون، فالسعر والكمية بيطلعوا متل ما رح ينحسبوا عند تأكيد الطلب.
 * النتائج بنفس ترتيب groups (null إذا لسا ما وصل الرد).
 */
export function useOrderQuotes(groups: InvoiceGroup[], couponCode: string | undefined, enabled: boolean) {
  const [nonce, setNonce] = useState(0)
  const requests = useMemo(
    () => groups.map((g, idx) => {
      const first = groups.findIndex((x) => x.mode === 'RENTAL')
      return bodyFor(g, couponCode, idx === first)
    }),
    [groups, couponCode],
  )
  const key = JSON.stringify(requests) + `#${nonce}`
  const [result, setResult] = useState<{ key: string; quotes: (Quote | null)[]; failed: boolean } | null>(null)

  useEffect(() => {
    if (!enabled || requests.every((r) => r === null)) return
    let cancelled = false
    const id = window.setTimeout(() => {
      Promise.all(requests.map((r) => (r ? ordersApi.quote(r).then(parseQuote) : Promise.resolve(null))))
        .then((quotes) => { if (!cancelled) setResult({ key, quotes, failed: quotes.some((q, i) => requests[i] && !q) }) })
        .catch(() => { if (!cancelled) setResult({ key, quotes: requests.map(() => null), failed: true }) })
    }, 300)
    return () => { cancelled = true; window.clearTimeout(id) }
  }, [enabled, key, requests])

  const fresh = result?.key === key ? result : null
  return {
    quotes: fresh?.quotes ?? requests.map(() => null),
    /** true إذا المبالغ من الباك فعلاً مو تقدير */
    exact: !!fresh && !fresh.failed,
    refresh: useCallback(() => setNonce((n) => n + 1), []),
  }
}
