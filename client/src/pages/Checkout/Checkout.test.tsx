// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const item = {
  key: 'RENTAL-14', gameId: 14, mode: 'RENTAL', quantity: 1, days: 3, name: 'لعبة', image: null,
  rentPrice: '10000', buyPrice: '235000', maxQty: 5, deliveryDate: '2099-01-01', address: '',
}

// قيم ثابتة بين الرسومات (مثل الـproviders الحقيقية) حتى ما يصير loop
const stable = vi.hoisted(() => ({
  prefs: { t: (ar: string) => ar, language: 'ar' },
  auth: { user: { id: 1, name: '', phone: '', role: 'CUSTOMER' }, isAdmin: false },
  toast: { notify: () => undefined },
  undo: { start: () => undefined },
  shop: { items: [] as unknown[], remove: () => undefined, address: '' },
}))
vi.mock('../../context/PreferencesContext', () => ({ usePreferences: () => stable.prefs }))
vi.mock('../../context/AuthContext', () => ({ useAuth: () => stable.auth }))
vi.mock('../../context/ToastContext', () => ({ useToast: () => stable.toast }))
vi.mock('../../components/UndoSend/UndoSend', () => ({ useUndoSend: () => stable.undo }))
vi.mock('../../lib/usePageMeta', () => ({ usePageMeta: () => undefined }))
vi.mock('../../lib/useShopActions', () => ({
  useCartStockCheck: () => undefined,
  useShopActions: () => stable.shop,
}))
vi.mock('../../lib/endpoints', () => ({
  addressesApi: { list: () => Promise.resolve([]) },
  couponsApi: { listMine: () => Promise.resolve([]) },
  ordersApi: { create: vi.fn(), quote: vi.fn(() => Promise.reject(new Error('offline'))) },
  invalidate: vi.fn(),
}))

import Checkout from './Checkout'

stable.shop.items = [item]

afterEach(cleanup)

describe('Checkout form (react-hook-form + zod)', () => {
  it('الإرسال الفارغ بيعرض كل الأخطاء تحت الحقول ويركّز أول حقل خاطئ', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /تأكيد/ }))
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3))
    const name = screen.getByLabelText(/الاسم الكامل/)
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(name.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.activeElement).toBe(name)
  })

  it('بتختفي رسالة الحقل بعد تصحيحه', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /تأكيد/ }))
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3))
    fireEvent.change(screen.getByLabelText(/الاسم الكامل/), { target: { value: 'أحمد حلبي' } })
    await waitFor(() => expect(screen.getByLabelText(/الاسم الكامل/).getAttribute('aria-invalid')).toBe('false'))
  })
})
