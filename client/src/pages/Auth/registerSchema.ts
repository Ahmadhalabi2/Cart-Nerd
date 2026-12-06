import { z } from 'zod'
import { tr } from '../../lib/i18n'

/* مخطط التحقق (zod): الرسائل بتتولّد وقت الاستدعاء حتى تتبع اللغة الحالية */
export const registerSchema = () =>
  z
    .object({
      name: z.string().trim().min(1, tr('الاسم مطلوب (حتى 50 حرف).', 'Name is required (up to 50 characters).')).max(50, tr('الاسم مطلوب (حتى 50 حرف).', 'Name is required (up to 50 characters).')),
      email: z.string().trim().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, tr('اكتب إيميل صحيح.', 'Enter a valid email.')),
      phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, tr('رقم الموبايل غير صحيح، مثال: 0991234567 أو +963991234567', 'Invalid phone number, e.g. 0991234567 or +963991234567')),
      password: z.string().min(8, tr('كلمة السر من 8 لـ 128 حرف.', 'Password must be 8 to 128 characters.')).max(128, tr('كلمة السر من 8 لـ 128 حرف.', 'Password must be 8 to 128 characters.')),
      confirm: z.string(),
    })
    .refine((v) => v.confirm === v.password, { path: ['confirm'], message: tr('كلمتا السر غير متطابقتين.', "Passwords don't match.") })

export type RegisterValues = z.infer<ReturnType<typeof registerSchema>>

