import { describe, expect, it } from 'vitest'
import { checkoutSchema } from './checkoutSchema'

describe('checkoutSchema', () => {
  it('كل الأخطاء مرة وحدة', () => {
    const r = checkoutSchema.safeParse({ fullName: 'a', phone: '12' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toEqual(['fullName', 'phone'])
  })
  it('اسم وموبايل صحيحين بيمرقوا (العنوان من السلة)', () => {
    expect(checkoutSchema.safeParse({ fullName: 'أحمد', phone: '0991234567' }).success).toBe(true)
  })
})
