import { describe, expect, it } from 'vitest'
import { addDays, buildGroups, estimateCouponOff, groupTotal, isoDate, lineSubtotal } from './checkoutMath'
import type { CartItem } from '../../context/CartContext'

const item = (over: Partial<CartItem>): CartItem => ({
  key: 'RENTAL-1', gameId: 1, mode: 'RENTAL', quantity: 1, days: 1, name: 'x', image: null,
  rentPrice: '1000', buyPrice: '5000', maxQty: 5, ...over,
}) as CartItem

describe('checkoutMath', () => {
  it('إيجار = سعر اليوم × الكمية × الأيام', () => {
    expect(lineSubtotal(item({ quantity: 2, days: 3 }))).toBe(6000)
  })
  it('شراء = السعر × الكمية', () => {
    expect(lineSubtotal(item({ mode: 'PURCHASE', quantity: 2 }))).toBe(10000)
  })
  it('مجموع المجموعة', () => {
    expect(groupTotal([item({ days: 2 }), item({ key: 'RENTAL-2', gameId: 2, days: 1 })])).toBe(3000)
  })
  it('فاتورة لكل نوع ولكل عنوان', () => {
    const groups = buildGroups([
      item({ key: 'RENTAL-1', address: 'دمشق' }),
      item({ key: 'RENTAL-2', gameId: 2, address: 'حلب' }),
      item({ key: 'RENTAL-3', gameId: 3, address: 'دمشق' }),
      item({ key: 'PURCHASE-4', gameId: 4, mode: 'PURCHASE' }),
    ])
    expect(groups.map((g) => [g.mode, g.address, g.items.length])).toEqual([
      ['RENTAL', 'دمشق', 2], ['RENTAL', 'حلب', 1], ['PURCHASE', '', 1],
    ])
  })
  it('خصم الكوبون نسبة أو مبلغ ثابت وما بيتجاوز الأساس', () => {
    expect(estimateCouponOff(10000, { discount_type: 'PERCENTAGE', discount_value: '10' })).toBe(1000)
    expect(estimateCouponOff(3000, { discount_type: 'FIXED', discount_value: 5000 })).toBe(3000)
  })
  it('التواريخ', () => {
    expect(isoDate(new Date(2026, 11, 6))).toBe('2026-12-06')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })
})
