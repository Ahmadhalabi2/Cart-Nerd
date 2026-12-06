import { describe, expect, it } from 'vitest'
import { registerSchema } from './registerSchema'

const ok = { name: 'أحمد', email: 'a@b.co', phone: '0991234567', password: '12345678', confirm: '12345678' }

describe('registerSchema', () => {
  it('بيانات صحيحة', () => {
    expect(registerSchema().safeParse(ok).success).toBe(true)
  })
  it('كل حقل برسالته', () => {
    const r = registerSchema().safeParse({ name: '', email: 'x', phone: '12', password: '1', confirm: '2' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(expect.arrayContaining(['email', 'name', 'password', 'phone']))
  })
  it('كلمتا السر لازم تتطابقا', () => {
    const r = registerSchema().safeParse({ ...ok, confirm: 'different1' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0].path[0]).toBe('confirm')
  })
  it('رقم دولي مقبول', () => {
    expect(registerSchema().safeParse({ ...ok, phone: '+963991234567' }).success).toBe(true)
  })
})
