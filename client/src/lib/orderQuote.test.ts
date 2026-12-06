import { describe, expect, it } from 'vitest'
import { estimateRental } from './orderQuote'
import type { CartItem } from '../context/CartContext'

const item = { mode: 'RENTAL', rentPrice: '20000', quantity: 2, days: 5 } as unknown as CartItem

describe('estimateRental (معادلات الباك)', () => {
  it('إيجار 200 ألف: تأمين 50 ألف، المجموع 250 ألف', () => {
    const q = estimateRental([item])
    expect(q).toEqual({ rental_fee: 200000, security_deposit_total: 50000, discount_amount: 0, total_amount: 250000 })
  })
  it('الخصم 20 ألف بينزل من المجموع ما من التأمين: 230 ألف', () => {
    const q = estimateRental([item], 20000)
    expect(q.security_deposit_total).toBe(50000)
    expect(q.total_amount).toBe(230000)
  })
})
