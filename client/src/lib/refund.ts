import type { RefundReason, RefundStatus } from './types'

type T = (ar: string, en: string) => string
export type RefundTone = 'neutral' | 'gold' | 'success'

/** نص ولون حالة الاسترجاع (NOT_REQUIRED رمادي، PENDING برتقالي/ذهبي، COMPLETED أخضر) */
export function refundBadge(status: RefundStatus, t: T): { label: string; tone: RefundTone } {
  switch (status) {
    case 'PENDING':
      return { label: t('الاسترجاع قيد المعالجة', 'Refund pending'), tone: 'gold' }
    case 'COMPLETED':
      return { label: t('تم الاسترجاع', 'Refunded'), tone: 'success' }
    default:
      return { label: t('لا يوجد استرجاع', 'No refund'), tone: 'neutral' }
  }
}

export function refundReasonLabel(reason: RefundReason | null, t: T): string {
  switch (reason) {
    case 'CUSTOMER_CANCELLATION': return t('إلغاء من الزبون', 'Cancelled by customer')
    case 'ADMIN_CANCELLATION': return t('إلغاء من الإدارة', 'Cancelled by admin')
    case 'SELECTION_DEADLINE_EXPIRED': return t('انتهت مهلة اختيار الألعاب', 'Game selection deadline expired')
    default: return ''
  }
}
