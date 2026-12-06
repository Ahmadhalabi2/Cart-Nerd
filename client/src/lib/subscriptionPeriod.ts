import type { Subscription } from './types'
import { isoDate } from '../pages/Checkout/checkoutMath'

/** يضيف شهر تقويمي (31 يناير + شهر = آخر يوم من فبراير، مو مارس) */
export function addOneMonth(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  out.setDate(Math.min(d.getDate(), new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate()))
  return out
}

const dayOnly = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/**
 * مدة الاشتراك شهر من بدايته: أول توصيل (وإلا تاريخ موافقة الإدارة، وإلا الإنشاء).
 * الاشتراك مفعّل فقط (ACTIVE) بيطلع له عدّاد؛ غير هيك null.
 */
export function subscriptionPeriod(s: Pick<Subscription, 'status' | 'first_delivery_at' | 'admin_approved_at' | 'created_at'>, now = new Date()) {
  if (s.status !== 'ACTIVE') return null
  const startRaw = s.first_delivery_at || s.admin_approved_at || s.created_at
  const start0 = startRaw ? new Date(startRaw) : null
  if (!start0 || Number.isNaN(start0.getTime())) return null
  const start = dayOnly(start0)
  const end = addOneMonth(start)
  const today = dayOnly(now)
  const DAY = 86_400_000
  const total = Math.round((end.getTime() - start.getTime()) / DAY)
  const daysLeft = Math.max(0, Math.round((end.getTime() - today.getTime()) / DAY))
  const elapsed = Math.min(total, Math.max(0, Math.round((today.getTime() - start.getTime()) / DAY)))
  return { start: isoDate(start), end: isoDate(end), endMs: end.getTime(), startMs: start.getTime(), daysLeft, total, progress: total ? elapsed / total : 0, ended: today >= end }
}

/** المتبقي بالأيام/الساعات/الدقايق/الثواني (صفر إذا خلص) */
export function splitRemaining(endMs: number, nowMs: number) {
  const total = Math.max(0, Math.floor((endMs - nowMs) / 1000))
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: total === 0,
  }
}

/** قبل بداية الاشتراك (أول توصيل بالمستقبل) بنعرض مدته كاملة (28/29/30/31 يوم) بدل ما نعدّ من اليوم */
export function timerState(p: { startMs: number; endMs: number }, nowMs: number) {
  return { started: nowMs >= p.startMs, ...splitRemaining(p.endMs, Math.max(nowMs, p.startMs)) }
}
