import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle, CreditCard, HandCoins, XCircle } from '@phosphor-icons/react'
import { EmptyState, ErrorState, PageShell, StatusBadge } from '../../components/ui/ui'
import { TableSkeleton } from '../../components/ui/Skeleton'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { usePreferences } from '../../context/PreferencesContext'
import { ApiError, errorMessage } from '../../lib/api'
import { refundBadge, refundReasonLabel } from '../../lib/refund'
import { adminSubscriptionsApi } from '../../lib/endpoints'
import { loadAdminPending, subscriptionsItems } from '../../lib/adminData'
import { formatDate, formatPrice } from '../../lib/format'
import type { Subscription, SubscriptionStatus } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import AdminNav from './AdminNav'
import AdminSubscriptionWeeks from './AdminSubscriptionWeeks'
import '../Subscriptions/Subscriptions.css'
import './AdminCafes.css'

type Tone = 'neutral' | 'gold' | 'success' | 'danger' | 'info'
const STATUS: Record<SubscriptionStatus, [ar: string, en: string, tone: Tone]> = {
  PENDING:   ['بانتظار الموافقة', 'Pending', 'gold'],
  APPROVED:  ['معتمد', 'Approved', 'info'],
  ACTIVE:    ['فعّال', 'Active', 'success'],
  COMPLETED: ['مكتمل', 'Completed', 'success'],
  REJECTED:  ['مرفوض', 'Rejected', 'danger'],
  CANCELLED: ['ملغى', 'Cancelled', 'danger'],
  EXPIRED:   ['منتهي', 'Expired', 'neutral'],
}
type Filter = 'ALL' | 'REFUNDS' | SubscriptionStatus
const FILTERS: Filter[] = ['PENDING', 'APPROVED', 'ACTIVE', 'EXPIRED', 'REFUNDS', 'ALL']

export default function AdminSubscriptions() {
  const { t } = usePreferences()
  usePageMeta(t('إدارة الاشتراكات', 'Manage subscriptions'), undefined, { noindex: true })
  const { notify } = useToast()
  const confirm = useConfirm()
  const [filter, setFilter] = useState<Filter>('PENDING')
  const [all, setAll] = useState<Subscription[]>([])
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [weeksId, setWeeksId] = useState<number | null>(null)

  /** تحميل القائمة */
  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setAll(subscriptionsItems(await adminSubscriptionsApi.list({})))
      setLoaded(true)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  // «استرجاعات معلّقة» فلتر بالواجهة: الـ API ما فيه فلتر بـ refund_status
  const matches = (s: Subscription, f: Filter) =>
    f === 'ALL' ? true : f === 'REFUNDS' ? s.refund_status === 'PENDING' : s.status === f
  const rows = all.filter((s) => matches(s, filter))
  const count = (f: Filter) => all.filter((s) => matches(s, f)).length

  /** تأكيد إنو الأدمن دفع الاسترجاع للزبون */
  async function markRefunded(s: Subscription) {
    const ok = await confirm({
      title: t(`تأكيد دفع الاسترجاع #${s.id}؟`, `Confirm refund payment #${s.id}?`),
      message: t(
        `تأكد إنك دفعت ${formatPrice(s.refund_amount)} للزبون فعلاً. الدفع بيتم برّا النظام، وهاد بس بيسجّل إنو تم. ما بيتراجع عنه.`,
        `Make sure you actually paid ${formatPrice(s.refund_amount)} to the customer. Payment happens outside the system; this only records it. It cannot be undone.`,
      ),
      confirmLabel: t('تأكيد الدفع', 'Confirm payment'),
    })
    if (!ok) return
    setBusyId(s.id)
    try {
      const res = await adminSubscriptionsApi.refund(s.id)
      // نحدّث الصف من رد السيرفر بدون ما نعيد تحميل القائمة
      setAll((cur) => cur.map((x) => (x.id === s.id ? { ...x, refund_status: res.refund_status, refund_amount: res.refund_amount, refunded_at: res.refunded_at } : x)))
      notify(t('تم تسجيل الاسترجاع.', 'Refund recorded.'), 'success')
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SUBSCRIPTION_REFUND_NOT_PENDING') {
        notify(t('الاسترجاع ما عاد معلّق (ممكن أدمن تاني سجّله). حدّثنا القائمة.', 'This refund is no longer pending (another admin may have recorded it). The list was refreshed.'), 'error')
        void reload()
      } else if (err instanceof ApiError && err.code === 'SUBSCRIPTION_NOT_FOUND') {
        notify(t('الاشتراك غير موجود.', 'Subscription not found.'), 'error')
        void reload()
      } else {
        notify(errorMessage(err), 'error')
      }
    } finally {
      setBusyId(null)
    }
  }

  async function act(s: Subscription, kind: 'approve' | 'reject') {
    const approve = kind === 'approve'
    const ok = await confirm({
      title: approve
        ? t(`قبول طلب الاشتراك #${s.id}؟`, `Approve subscription #${s.id}?`)
        : t(`رفض طلب الاشتراك #${s.id}؟`, `Reject subscription #${s.id}?`),
      message: approve
        ? t('تأكد إنك استلمت الدفعة. بعد القبول بتنفتح للمشترك مهلة 72 ساعة لاختيار ألعابه.',
            'Make sure the payment was received. After approval the subscriber has 72 hours to pick games.')
        : t('الرفض ممكن بس قبل القبول ولا يمكن التراجع عنه.', 'Rejection is only possible before approval and cannot be undone.'),
      confirmLabel: approve ? t('قبول', 'Approve') : t('رفض', 'Reject'),
      tone: approve ? undefined : 'danger',
    })
    if (!ok) return
    setBusyId(s.id)
    try {
      await (approve ? adminSubscriptionsApi.approve(s.id) : adminSubscriptionsApi.reject(s.id))
      notify(approve ? t('تم قبول الطلب.', 'Request approved.') : t('تم رفض الطلب.', 'Request rejected.'))
      void reload()
      void loadAdminPending(true)
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={t('الاشتراكات', 'Subscriptions')}
      subtitle={t('طلبات الاشتراك الجديدة — اقبل الطلب بعد استلام الدفعة أو ارفضه.', 'New subscription requests — approve once payment is received, or reject.')}
    >
      <AdminNav />
      <section className="ui-card">
        <div className="acf-toolbar">
          <div className="acf-chips" role="group" aria-label={t('فلتر الحالة', 'Status filter')}>
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                className={`acf-chip ${filter === f ? 'is-active' : ''}`}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === 'ALL' ? t('الكل', 'All') : f === 'REFUNDS' ? t('استرجاعات معلّقة', 'Pending refunds') : t(STATUS[f][0], STATUS[f][1])} <span>{count(f)}</span>
              </button>
            ))}
          </div>
        </div>

        {loading && !loaded ? (
          <TableSkeleton rows={6} cols={7} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void reload()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<CreditCard size={28} />} title={t('ما في طلبات اشتراك بهالفلتر', 'No subscription requests match this filter')} />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('المشترك', 'Subscriber')}</th>
                  <th>{t('الباقة', 'Package')}</th>
                  <th>{t('السعر', 'Price')}</th>
                  <th>{t('الحالة', 'Status')}</th>
                  <th>{t('المواعيد', 'Dates')}</th>
                  <th>{t('الاسترجاع', 'Refund')}</th>
                  <th><span className="sr-only">{t('إجراءات', 'Actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const [ar, en, tone] = STATUS[s.status] ?? [s.status, s.status, 'neutral' as Tone]
                  return (
                    <tr key={s.id}>
                      <td className="ui-td-main"><b>#{s.id}</b></td>
                      <td data-label={t('المشترك', 'Subscriber')}>
                        {(() => {
                          const name = s.customer_name || s.user_name || s.user?.name
                          const email = s.customer_email || s.user_email || s.user?.email
                          return (
                            <>
                              <b>{name || t(`مستخدم #${s.user_id}`, `User #${s.user_id}`)}</b>
                              {s.cafe_name && <small className="adm-sub-email">{s.cafe_name}</small>}
                              {email && <small className="adm-sub-email" dir="ltr">{email}</small>}
                              {s.customer_phone && <small className="adm-sub-email" dir="ltr">{s.customer_phone}</small>}
                            </>
                          )
                        })()}
                      </td>
                      <td data-label={t('الباقة', 'Package')}>{s.package_name ?? `#${s.package_id}`}</td>
                      <td data-label={t('السعر', 'Price')}>{formatPrice(s.package_price_snapshot)}</td>
                      <td data-label={t('الحالة', 'Status')}>
                        <StatusBadge tone={tone}>{t(ar, en)}</StatusBadge>
                        {/* handled_by = آخر أدمن تعامل مع الاشتراك (موافقة أو رفض أو إلغاء)، مو دايماً يلي وافق */}
                        {s.handled_by_name && <small className="adm-sub-email">{t('آخر معالجة', 'Last handled by')}: {s.handled_by_name}</small>}
                      </td>
                      <td data-label={t('المواعيد', 'Dates')} className="adm-sub-dates">
                        <small className="adm-sub-email">{t('الطلب', 'Requested')}: {formatDate(s.created_at)}</small>
                        {s.admin_approved_at && <small className="adm-sub-email">{t('تأكيد الدفع', 'Payment confirmed')}: {formatDate(s.admin_approved_at)}</small>}
                        {s.status === 'APPROVED' && s.selection_deadline_at && (
                          <small className="adm-sub-email">{t('مهلة اختيار الألعاب', 'Games deadline')}: {formatDate(s.selection_deadline_at)}</small>
                        )}
                        {s.status === 'EXPIRED' && s.selection_deadline_at && (
                          <small className="adm-sub-email">{t('انتهت المهلة', 'Deadline passed')}: {formatDate(s.selection_deadline_at)}</small>
                        )}
                        {s.games_finalized_at && <small className="adm-sub-email">{t('تثبيت الألعاب', 'Games confirmed')}: {formatDate(s.games_finalized_at)}</small>}
                        {s.first_delivery_at && <small className="adm-sub-email">{t('أول توصيل', 'First delivery')}: {formatDate(s.first_delivery_at)}</small>}
                      </td>
                      <td data-label={t('الاسترجاع', 'Refund')}>
                        {(() => {
                          const rb = refundBadge(s.refund_status, t)
                          const reason = refundReasonLabel(s.refund_reason, t)
                          return (
                            <>
                              <StatusBadge tone={rb.tone}>{rb.label}</StatusBadge>
                              {s.refund_status !== 'NOT_REQUIRED' && <small className="adm-sub-email">{formatPrice(s.refund_amount)}</small>}
                              {s.refund_status === 'COMPLETED' && s.refunded_at && <small className="adm-sub-email">{formatDate(s.refunded_at, true)}</small>}
                              {s.refund_status !== 'NOT_REQUIRED' && reason && <small className="adm-sub-email">{reason}</small>}
                            </>
                          )
                        })()}
                      </td>
                      <td className="ui-td-actions">
                        {s.games_finalized_at && (
                          <span className="acf-actions">
                            <button type="button" className="ui-btn ui-btn--sm" onClick={() => setWeeksId(s.id)}>
                              {t('ألعاب الأسابيع', 'Weekly games')}
                            </button>
                          </span>
                        )}
                        {s.status === 'PENDING' && (
                          <span className="acf-actions">
                            <button type="button" className="ui-btn ui-btn--sm" disabled={busyId === s.id} onClick={() => act(s, 'approve')}>
                              <CheckCircle size={14} aria-hidden="true" /> {t('قبول', 'Approve')}
                            </button>
                            <button type="button" className="ui-btn ui-btn--danger ui-btn--sm" disabled={busyId === s.id} onClick={() => act(s, 'reject')}>
                              <XCircle size={14} aria-hidden="true" /> {t('رفض', 'Reject')}
                            </button>
                          </span>
                        )}
                        {s.refund_status === 'PENDING' && (
                          <span className="acf-actions">
                            <button type="button" className="ui-btn ui-btn--sm" disabled={busyId === s.id} onClick={() => markRefunded(s)}>
                              <HandCoins size={14} aria-hidden="true" /> {t('تأكيد دفع الاسترجاع', 'Confirm refund paid')}
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {weeksId != null && <AdminSubscriptionWeeks id={weeksId} onClose={() => setWeeksId(null)} />}
    </PageShell>
  )
}
