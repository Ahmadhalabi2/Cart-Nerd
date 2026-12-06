import { describe, expect, it } from 'vitest'
import { checkoutSchema } from './checkoutSchema'

describe('checkoutSchema', () => {
  it('كل الأخطاء مرة وحدة', () => {
    const r = checkoutSchema(true).safeParse({ fullName: 'a', phone: '12', detail: '' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toEqual(['fullName', 'phone', 'detail'])
  })
  it('العنوان العام اختياري إذا كل لعبة إلها عنوان', () => {
    expect(checkoutSchema(false).safeParse({ fullName: 'أحمد', phone: '0991234567', detail: '' }).success).toBe(true)
  })
})
