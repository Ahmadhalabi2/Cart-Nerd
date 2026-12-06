import { describe, expect, it } from 'vitest'
import { addOneMonth, subscriptionPeriod } from './subscriptionPeriod'

const base = { status: 'ACTIVE' as const, first_delivery_at: '2026-12-06T10:00:00', admin_approved_at: null, created_at: '2026-12-01T10:00:00' }

describe('subscriptionPeriod', () => {
  it('شهر من أول توصيل', () => {
    const p = subscriptionPeriod(base, new Date(2026, 11, 16))!
    expect(p.end).toBe('2027-01-06')
    expect(p.total).toBe(31)
    expect(p.daysLeft).toBe(21)
    expect(p.ended).toBe(false)
  })
  it('بينتهي بتاريخ النهاية', () => {
    expect(subscriptionPeriod(base, new Date(2027, 0, 6))!.ended).toBe(true)
    expect(subscriptionPeriod(base, new Date(2027, 0, 6))!.daysLeft).toBe(0)
  })
  it('31 يناير + شهر = آخر فبراير', () => {
    expect(addOneMonth(new Date(2027, 0, 31)).getMonth()).toBe(1)
    expect(addOneMonth(new Date(2027, 0, 31)).getDate()).toBe(28)
  })
  it('غير المفعّل ما إله عدّاد', () => {
    expect(subscriptionPeriod({ ...base, status: 'PENDING' })).toBeNull()
  })
})
