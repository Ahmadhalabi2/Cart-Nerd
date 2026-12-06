import { z } from 'zod'
import { tr } from '../../lib/i18n'

/** تحقق بيانات التوصيل بصفحة الدفع: الاسم والموبايل بس. العنوان بيجي من السلة وثابت. */
export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, tr('اكتب اسمك الكامل.', 'Enter your full name.')),
  phone: z.string().refine((v) => v.replace(/\D/g, '').length >= 7, tr('اكتب رقم موبايل صحيح.', 'Enter a valid phone number.')),
})

export type CheckoutValues = { fullName: string; phone: string }
