import { toNumber } from '../../lib/format'
import type { CartItem } from '../../context/CartContext'
import type { OrderType } from '../../lib/types'

/** قواعد الإيجار عند الباك: البدء خلال 7 أيام، المدة 1..30 يوم */
export const MAX_ADVANCE_DAYS = 7
export const MAX_RENTAL_DAYS = 30

/** صيغة YYYY-MM-DD بتوقيت محلي (مو UTC) */
export function isoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}

/** مجموع سطر السلة. rentPrice = سعر اليوم */
export const lineSubtotal = (item: CartItem) =>
  item.mode === 'RENTAL'
    ? toNumber(item.rentPrice) * item.quantity * item.days
    : toNumber(item.buyPrice) * item.quantity

export const groupTotal = (items: CartItem[]) => items.reduce((sum, i) => sum + lineSubtotal(i), 0)

export interface InvoiceGroup {
  mode: OrderType
  address: string
  items: CartItem[]
}

/** فاتورة (طلب مستقل) لكل نوع ولكل عنوان توصيل: الإيجار أولاً ثم الشراء */
export function buildGroups(items: CartItem[]): InvoiceGroup[] {
  const out: InvoiceGroup[] = []
  for (const mode of ['RENTAL', 'PURCHASE'] as OrderType[]) {
    const byAddress = new Map<string, CartItem[]>()
    for (const i of items.filter((x) => x.mode === mode)) {
      const k = (i.address || '').trim()
      byAddress.set(k, [...(byAddress.get(k) ?? []), i])
    }
    for (const [address, its] of byAddress) out.push({ mode, address, items: its })
  }
  return out
}

/** خصم تقديري للكوبون على أساس معيّن (الخصم الفعلي بيحسبه السيرفر) */
export function estimateCouponOff(base: number, coupon: { discount_type: string; discount_value: string | number }): number {
  return Math.min(
    base,
    coupon.discount_type === 'PERCENTAGE' ? (base * toNumber(coupon.discount_value)) / 100 : toNumber(coupon.discount_value),
  )
}
