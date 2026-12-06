import { z } from 'zod'
import { tr } from '../../lib/i18n'

/** تحقق بيانات التوصيل بصفحة الدفع. العنوان العام مطلوب بس إذا في ألعاب بلا عنوان خاص بالسلة. */
export const checkoutSchema = (needsDetail: boolean) =>
  z.object({
    fullName: z.string().trim().min(2, tr('اكتب اسمك الكامل.', 'Enter your full name.')),
    phone: z.string().refine((v) => v.replace(/\D/g, '').length >= 7, tr('اكتب رقم موبايل صحيح.', 'Enter a valid phone number.')),
    detail: needsDetail
      ? z.string().trim().min(3, tr('اكتب العنوان التفصيلي (3 أحرف على الأقل).', 'Enter the detailed address (at least 3 characters).'))
      : z.string(),
  })

export type CheckoutValues = { fullName: string; phone: string; detail: string }
