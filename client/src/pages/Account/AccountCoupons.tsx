import { Ticket } from '@phosphor-icons/react'

import { EmptyState, ErrorState } from '../../components/ui/ui'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { couponsApi } from '../../lib/endpoints'
import type { CouponStatus } from '../../lib/types'
import { couponDiscount, formatDate, formatPrice } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'


/* ═══════════════ طلباتي ═══════════════ */
/* ═══════════════ كوبوناتي ═══════════════
 * من السيرفر: GET /coupons/me. الكوبون بينستعمل مرة وحدة على طلب إيجار من صفحة إتمام الطلب.
 */
const COUPON_STATUS: Record<CouponStatus, { ar: string; en: string; tone: 'success' | 'muted' | 'danger' }> = {
  AVAILABLE: { ar: 'متاح', en: 'Available', tone: 'success' },
  SCHEDULED: { ar: 'لسا ما بلّش', en: 'Not started yet', tone: 'muted' },
  USED: { ar: 'مستخدم', en: 'Used', tone: 'muted' },
  EXPIRED: { ar: 'منتهي', en: 'Expired', tone: 'danger' },
  INACTIVE: { ar: 'موقوف', en: 'Inactive', tone: 'muted' },
}

export function AccountCoupons() {
  const { t } = usePreferences()
  const { notify } = useToast()
  const { data, error, loading, reload } = useAsync((signal) => couponsApi.listMine(signal), [])
  const coupons = data ?? []

  return (
    <section className="ui-card" aria-labelledby="acc-coupons">
      <div className="acc-head">
        <h2 id="acc-coupons">
          <Ticket size={17} aria-hidden="true" /> {t('كوبوناتي', 'My Coupons')}
        </h2>
      </div>

      {loading && !data ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>{t('جارٍ التحميل...', 'Loading...')}</p>
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : coupons.length === 0 ? (
        <EmptyState
          icon={<Ticket size={28} />}
          title={t('ما في كوبونات', 'No coupons')}
          text={t('بتوصلك كوبونات خصم على الإيجار كمكافأة لما تكمّل طلباتك.', 'You get rental discount coupons as a reward for completing orders.')}
        />
      ) : (
        <div className="coupons-grid">
          {coupons.map((coupon) => {
            const st = COUPON_STATUS[coupon.status] ?? { ar: coupon.status, en: coupon.status, tone: 'muted' as const }
            const min = Number(coupon.min_order_amount)
            return (
              <article key={coupon.id} className={`coupon-card coupon-card--${st.tone}`}>
                <div className="coupon-header">
                  <Ticket size={24} weight="duotone" />
                  <span className={`coupon-status coupon-status--${st.tone}`}>
                    {t(st.ar, st.en)}
                  </span>
                </div>

                <div className="coupon-code" dir="ltr">{coupon.code}</div>

                <div className="coupon-discount">
                  {couponDiscount(coupon)} {t('خصم', 'off')}
                </div>

                <p className="coupon-condition">
                  {coupon.applicable_to === 'PURCHASE'
                    ? t('على الشراء', 'On purchases')
                    : t('على طلبات الإيجار', 'On rental orders')}
                  {min > 0 && t(` · الحد الأدنى ${formatPrice(min)}`, ` · Min ${formatPrice(min)}`)}
                </p>

                {coupon.status === 'SCHEDULED' && coupon.valid_from ? (
                  <time className="coupon-expiry">{t('بيبلّش', 'Starts')} {formatDate(coupon.valid_from)}</time>
                ) : coupon.expires_at ? (
                  <time className="coupon-expiry">{t('ينتهي في', 'Expires')} {formatDate(coupon.expires_at)}</time>
                ) : null}

                {coupon.status === 'AVAILABLE' && (
                  <button
                    type="button"
                    className="coupon-copy-btn"
                    onClick={() => {
                      void navigator.clipboard?.writeText(coupon.code)
                      notify(t('تم نسخ الكود', 'Code copied'))
                    }}
                  >
                    {t('نسخ الكود', 'Copy Code')}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}


