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

import { splitRemaining } from './subscriptionPeriod'
describe('splitRemaining', () => {
  it('بيقسم الوقت لأيام وساعات ودقايق وثواني', () => {
    const r = splitRemaining(1_000_000 + (2 * 86_400 + 3 * 3600 + 4 * 60 + 5) * 1000, 1_000_000)
    expect(r).toMatchObject({ days: 2, hours: 3, minutes: 4, seconds: 5, done: false })
  })
  it('صفر بعد الانتهاء', () => {
    expect(splitRemaining(1000, 5000)).toMatchObject({ days: 0, seconds: 0, done: true })
  })
})

describe('طول الشهر حسب التقويم', () => {
  const total = (iso: string) => subscriptionPeriod({ ...base, first_delivery_at: iso }, new Date(2026, 0, 1))!.total
  it('31 يوم (كانون الأول) و30 (نيسان) و28 (شباط)', () => {
    expect(total('2026-12-11T10:00:00')).toBe(31)
    expect(total('2026-04-11T10:00:00')).toBe(30)
    expect(total('2027-02-11T10:00:00')).toBe(28)
    expect(total('2028-02-11T10:00:00')).toBe(29)
  })
})

import { timerState } from './subscriptionPeriod'
describe('timerState', () => {
  it('قبل البداية بيعرض المدة كاملة (31 يوم بين 11 كانون الأول و11 كانون الثاني)', () => {
    const p = subscriptionPeriod({ ...base, first_delivery_at: '2026-12-11T10:00:00' }, new Date(2026, 11, 6))!
    const r = timerState(p, new Date(2026, 11, 6, 17, 50).getTime())
    expect(r).toMatchObject({ started: false, days: 31, hours: 0, minutes: 0, seconds: 0 })
  })
  it('بعد البداية بيعدّ تنازلياً', () => {
    const p = subscriptionPeriod({ ...base, first_delivery_at: '2026-12-11T10:00:00' }, new Date(2026, 11, 12))!
    const r = timerState(p, new Date(2026, 11, 12, 12, 0).getTime())
    expect(r.started).toBe(true)
    expect(r.days).toBe(29)
    expect(r.hours).toBe(12)
  })
})
