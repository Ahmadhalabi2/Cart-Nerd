import { describe, expect, it } from 'vitest'
import { bookingsLabel, formatPrice, itemsLabel, normalizeArabic, playersLabel, toNumber } from './format'
import { refundBadge, refundReasonLabel } from './refund'
import { translateMessage } from './api'

const t = (ar: string) => ar

describe('format', () => {
  it('toNumber يرجّع 0 للقيم غير الصالحة', () => {
    expect(toNumber('abc')).toBe(0)
    expect(toNumber('12.5')).toBe(12.5)
  })
  it('formatPrice بفواصل آلاف', () => {
    expect(formatPrice(1500000)).toBe('1,500,000 ل.س')
  })
  it('جمع عربي صحيح', () => {
    expect(bookingsLabel(1)).toBe('1 حجز')
    expect(bookingsLabel(2)).toBe('حجزان')
    expect(bookingsLabel(5)).toBe('5 حجوزات')
    expect(itemsLabel(11)).toBe('11 صنف')
  })
  it('عدد اللاعبين', () => {
    expect(playersLabel(2, 4)).toBe('2-4 لاعبين')
  })
  it('normalizeArabic', () => {
    expect(normalizeArabic('أَلعابٌ')).toBe('العاب')
    expect(normalizeArabic('مدرسة')).toBe('مدرسه')
  })
})

describe('refund', () => {
  it('حالات الاسترجاع', () => {
    expect(refundBadge('COMPLETED', t).tone).toBe('success')
    expect(refundBadge('PENDING', t).tone).toBe('gold')
    expect(refundBadge('NOT_REQUIRED', t).tone).toBe('neutral')
  })
  it('سبب الاسترجاع', () => {
    expect(refundReasonLabel(null, t)).toBe('')
    expect(refundReasonLabel('ADMIN_CANCELLATION', t)).toBe('إلغاء من الإدارة')
  })
})

describe('translateMessage', () => {
  it('يرجّع النص نفسه إذا ما في ترجمة', () => {
    expect(typeof translateMessage('some unknown backend message')).toBe('string')
  })
})
