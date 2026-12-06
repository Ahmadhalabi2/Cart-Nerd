import { useMemo, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Crown } from '@phosphor-icons/react'
import { ErrorState } from '../../components/ui/ui'
import { TableSkeleton } from '../../components/ui/Skeleton'
import { usePreferences } from '../../context/PreferencesContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import { subscriptionsApi } from '../../lib/endpoints'
import type { Subscription, SubscriptionSelections, SubscriptionWeekSelection } from '../../lib/types'
import { formatDate, formatPrice, ORDER_STATUS_LABEL } from '../../lib/format'
import { weekFromGames, type WeekPick } from '../../lib/subscriptionDraft'
import { EditWeekModal } from './EditWeekModal'
import { useAsync } from '../../lib/useAsync'
import { subscriptionPeriod } from '../../lib/subscriptionPeriod'


/* ═══════════════ طلباتي ═══════════════ */
/* ═══════════════ اشتراكاتي ═══════════════
 * مربوطة بالسيرفر: GET /subscriptions/me + PATCH /subscriptions/:id/cancel
 */
const SUB_STATUS_LABELS: Record<string, [ar: string, en: string, tone: string]> = {
  PENDING:   ['بانتظار موافقة الإدارة', 'Awaiting admin approval', 'gold'],
  APPROVED:  ['معتمد — اختر ألعابك', 'Approved — pick your games', 'info'],
  ACTIVE:    ['فعّال', 'Active', 'success'],
  COMPLETED: ['مكتمل', 'Completed', 'success'],
  REJECTED:  ['مرفوض', 'Rejected', 'danger'],
  CANCELLED: ['ملغى', 'Cancelled', 'danger'],
  EXPIRED:   ['منتهي (انتهت مهلة الاختيار)', 'Expired (selection deadline passed)', 'neutral'],
}

export function AccountSubscriptions() {
  const { t } = usePreferences()
  const { notify } = useToast()
  const confirm = useConfirm()
  const [cancellingId, setCancellingId] = useState<number | null>(null)
  /* اشتراكات فاتح ألعابها (عرض فقط) */
  const [openGames, setOpenGames] = useState<number[]>([])
  const subs = useAsync((signal) => subscriptionsApi.me(signal), [])

  async function cancel(id: number) {
    const ok = await confirm({
      title: t('إلغاء الاشتراك؟', 'Cancel subscription?'),
      message: t(
        'رح يتلغى الاشتراك حسب سياسة الاسترجاع، وما فيك ترجع عن هالخطوة.',
        'The subscription will be cancelled per the refund policy, and this can\u2019t be undone.',
      ),
      confirmLabel: t('إلغاء الاشتراك', 'Cancel subscription'),
      tone: 'danger',
    })
    if (!ok) return
    setCancellingId(id)
    try {
      const res = await subscriptionsApi.cancel(id)
      notify(
        t(
          res.refund_status === 'PENDING' ? `تم إلغاء الاشتراك. استرجاع ${formatPrice(res.refund_amount)} قيد المعالجة.` : res.refund_status === 'COMPLETED' ? 'تم إلغاء الاشتراك وتم الاسترجاع.' : 'تم إلغاء الاشتراك. لا يوجد استرجاع.',
          res.refund_status === 'PENDING' ? `Subscription cancelled. A refund of ${formatPrice(res.refund_amount)} is being processed.` : res.refund_status === 'COMPLETED' ? 'Subscription cancelled and refunded.' : 'Subscription cancelled. No refund.',
        ),
        'success',
      )
      subs.reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="ui-card" aria-labelledby="acc-subs">
      <div className="acc-head">
        <h2 id="acc-subs">
          <Crown size={17} aria-hidden="true" /> {t('اشتراكاتي', 'My subscriptions')}
        </h2>
      </div>

      {subs.loading && !subs.data ? (
        <TableSkeleton rows={2} cols={4} />
      ) : subs.error ? (
        <ErrorState error={subs.error} onRetry={subs.reload} />
      ) : !subs.data || subs.data.length === 0 ? (
        <div className="acc-sub-status">
          <span className="acc-sub-icon" aria-hidden="true">
            <Crown size={26} weight="duotone" />
          </span>
          <div>
            <b>{t('ما عندك اشتراكات بعد', "You don't have subscriptions yet")}</b>
            <p>{t('اطلب باقة اشتراك من صفحة الاشتراكات وتوصلك ألعاب جديدة كل أسبوع.', 'Request a plan from the subscriptions page and get new games every week.')}</p>
            <Link className="ui-btn ui-btn--sm" to="/subscriptions">{t('شوف الباقات', 'See the plans')}</Link>
          </div>
        </div>
      ) : (
        <ul className="acc-list">
          {subs.data.map((s) => {
            const [ar, en, tone] = SUB_STATUS_LABELS[s.status] ?? [s.status, s.status, 'neutral']
            const cancellable = ['PENDING', 'APPROVED', 'ACTIVE'].includes(s.status)
            const hasGames = ['ACTIVE', 'COMPLETED'].includes(s.status)
            const gamesOpen = openGames.includes(s.id)
            const period = subscriptionPeriod(s)
            return (
              <li key={s.id} className="acc-box acc-sub">
                <div className="acc-address">
                  <div>
                    <b>
                      {s.package_name}
                      {s.package_kind === 'B2B' && s.cafe_name ? ` — ${s.cafe_name}` : ''}
                      {' '}
                      <span className={`ui-badge ui-badge--${tone}`}>{t(ar, en)}</span>
                    </b>
                    <p>
                      {t('الدفع عند التوصيل', 'Cash on delivery')} —{' '}
                      {Number(s.package_price_snapshot).toLocaleString('en-US')} {t('ل.س', 'SYP')}
                    </p>
                    {s.first_delivery_at && (
                      <p className="ui-note">
                        <CalendarCheck size={13} /> {t(
                          `أول توصيل: ${formatDate(s.first_delivery_at)}`,
                          `First delivery: ${formatDate(s.first_delivery_at)}`,
                        )}
                      </p>
                    )}
                    {period && (
                      <div className="acc-sub-countdown">
                        <p className="ui-note">
                          <CalendarCheck size={13} /> {period.ended
                            ? t(`انتهت مدة الاشتراك بتاريخ ${formatDate(period.end)}`, `The subscription period ended on ${formatDate(period.end)}`)
                            : t(
                              `باقي ${period.daysLeft} ${period.daysLeft === 1 ? 'يوم' : period.daysLeft === 2 ? 'يومين' : period.daysLeft <= 10 ? 'أيام' : 'يوم'} وينتهي الاشتراك (${formatDate(period.end)})`,
                              `${period.daysLeft} ${period.daysLeft === 1 ? 'day' : 'days'} left — ends ${formatDate(period.end)}`,
                            )}
                        </p>
                        <div className="acc-sub-bar" role="progressbar" aria-valuemin={0} aria-valuemax={period.total} aria-valuenow={Math.round(period.progress * period.total)} aria-label={t('تقدّم مدة الاشتراك', 'Subscription progress')}>
                          <span style={{ width: `${Math.round(period.progress * 100)}%` }} />
                        </div>
                      </div>
                    )}
                    {s.selection_deadline_at && s.status === 'APPROVED' && (
                      <p className="ui-note">
                        {t(
                          `اختر ألعابك قبل ${formatDate(s.selection_deadline_at)} من زر «اختر ألعاب الأسابيع الأربعة» تحت`,
                          `Pick your games before ${formatDate(s.selection_deadline_at)} from the button below`,
                        )}
                      </p>
                    )}
                    {s.refund_status === 'PENDING' && (
                      <p className="ui-note">
                        {t(
                          `استرجاع بقيمة ${formatPrice(s.refund_amount)} قيد المعالجة`,
                          `A refund of ${formatPrice(s.refund_amount)} is being processed`,
                        )}
                      </p>
                    )}
                    {s.refund_status === 'COMPLETED' && (
                      <p className="ui-note">
                        {t(
                          `تم الاسترجاع (${formatPrice(s.refund_amount)}) بتاريخ ${formatDate(s.refunded_at)}`,
                          `Refunded (${formatPrice(s.refund_amount)}) on ${formatDate(s.refunded_at)}`,
                        )}
                      </p>
                    )}
                    {s.refund_status === 'NOT_REQUIRED' && ['CANCELLED', 'EXPIRED'].includes(s.status) && (
                      <p className="ui-note">{t('لا يوجد استرجاع', 'No refund')}</p>
                    )}
                  </div>
                  {(cancellable || hasGames) && (
                    <div className="acc-address-actions">
                      {s.status === 'APPROVED' && (
                        <Link className="ui-btn ui-btn--sm" to={`/subscriptions/${s.id}/games`}>
                          {t('اختر ألعاب الأسابيع الأربعة', 'Choose your 4 weeks of games')}
                        </Link>
                      )}
                      {hasGames && (
                        <button
                          type="button"
                          className="ui-btn ui-btn--sm"
                          aria-expanded={gamesOpen}
                          onClick={() => setOpenGames((cur) => (gamesOpen ? cur.filter((x) => x !== s.id) : [...cur, s.id]))}
                        >
                          {gamesOpen ? t('إخفاء الألعاب', 'Hide games') : t('عرض ألعابي', 'View my games')}
                        </button>
                      )}
                      {cancellable && (
                        <button
                          type="button"
                          className="ui-btn ui-btn--danger ui-btn--sm"
                          onClick={() => void cancel(s.id)}
                          disabled={cancellingId === s.id}
                        >
                          {cancellingId === s.id ? t('جارٍ الإلغاء…', 'Cancelling…') : t('إلغاء', 'Cancel')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {hasGames && gamesOpen && <SubscriptionWeeks sub={s} />}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** هامش صغير فوق الـ 24 ساعة: ساعة الجهاز ممكن تختلف عن ساعة السيرفر (السيرفر بيرفض لو الباقي 24:00 أو أقل) */
const EDIT_CUTOFF_MS = 24 * 3600 * 1000 + 10 * 60 * 1000
const EDITABLE_ORDER = ['PENDING', 'CONFIRMED', 'PROCESSING']

/** سبب قفل تعديل الأسبوع، أو null إذا لسا بينعدّل */
function weekLockReason(w: SubscriptionWeekSelection, t: (ar: string, en: string) => string, now: number): string | null {
  if (!w.order_status || !EDITABLE_ORDER.includes(w.order_status)) {
    if (w.order_status === 'DELIVERING') return t('بالطريق إليك', 'On its way')
    if (w.order_status === 'DELIVERED' || w.order_status === 'COMPLETED') return t('تم التسليم', 'Delivered')
    return t('مقفول', 'Locked')
  }
  if (w.scheduled_delivery_at && new Date(w.scheduled_delivery_at).getTime() - now <= EDIT_CUTOFF_MS) {
    return t('قرب موعد التوصيل (أقل من 24 ساعة)', 'Delivery is close (under 24 hours)')
  }
  return null
}

/** ألعاب الأسابيع الأربعة مصنّفة بالفئات (GET /subscriptions/:id/selections)، وتعديل الأسابيع المفتوحة للاشتراك الفعّال */
function SubscriptionWeeks({ sub }: { sub: Subscription }) {
  const { t } = usePreferences()
  const [editing, setEditing] = useState<{ week: number; initial: WeekPick } | null>(null)
  /* كل دقيقة منحدّث الوقت، فالأسبوع اللي قرّب موعده بيتقفل لحاله بدون ما يعيد تحميل الصفحة */
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  const sel = useAsync((signal) => subscriptionsApi.selections(sub.id, signal) as Promise<SubscriptionSelections>, [sub.id])
  const weeks = sel.data?.weeks ?? []
  /* احتياط: إذا الرد ما فيه فئة اللعبة، منجيبها من كتالوج الاشتراكات */
  const catalog = useAsync((signal) => subscriptionsApi.catalog(signal), [])
  const tierOf = useMemo(() => {
    const m = new Map<number, 'A' | 'B' | 'C'>()
    for (const tier of ['A', 'B', 'C'] as const) for (const g of catalog.data?.[tier] ?? []) m.set(g.id, tier)
    return m
  }, [catalog.data])

  return (
    <div className="acc-weeks">
      <div className="acc-weeks-head">
        <b>{t('ألعابك حسب الأسبوع', 'Your games by week')}</b>
      </div>
      {sel.loading && !sel.data ? (
        <p className="ui-note">{t('جارٍ تحميل الألعاب…', 'Loading games…')}</p>
      ) : sel.error ? (
        <ErrorState error={sel.error} onRetry={sel.reload} />
      ) : weeks.length === 0 ? (
        <p className="ui-note">{t('لا توجد ألعاب محفوظة بعد.', 'No saved games yet.')}</p>
      ) : (
        <div className="acc-weeks-grid">
          {[...weeks].sort((a, b) => a.week_number - b.week_number).map((w) => {
            /* بس الألعاب اللي اختارها فعلاً لهالأسبوع (كمية > 0)، بدون تكرار */
            const chosen = w.games.filter((g, i, arr) => g.quantity > 0 && arr.findIndex((x) => x.game_id === g.game_id) === i)
            return (
            <div key={w.week_number} className="acc-week">
              <div className="acc-week-title">
                <b>{t(`الأسبوع ${w.week_number}`, `Week ${w.week_number}`)}</b>
                <small>
                  {w.scheduled_delivery_at && formatDate(w.scheduled_delivery_at)}
                  {w.order_status && ` · ${ORDER_STATUS_LABEL[w.order_status]}`}
                </small>
              </div>
              {(['A', 'B', 'C'] as const).map((tier) => {
                const games = chosen.filter((g) => (g.subscription_tier ?? tierOf.get(g.game_id)) === tier)
                if (games.length === 0) return null
                return (
                  <div key={tier} className="acc-week-tier">
                    <span className={`acc-tier-tag acc-tier-tag--${tier.toLowerCase()}`}>{t('الفئة', 'Tier')} {tier}</span>
                    <span className="acc-week-games">{games.map((g) => g.name).join('، ')}</span>
                  </div>
                )
              })}
              {chosen.length === 0 && <small>{t('بدون ألعاب', 'No games')}</small>}
              {sub.status === 'ACTIVE' && (() => {
                const lock = weekLockReason(w, t, now)
                return lock ? (
                  <small className="acc-week-lock">{t('التعديل مقفول: ', 'Editing locked: ')}{lock}</small>
                ) : (
                  <button
                    type="button"
                    className="ui-btn ui-btn--ghost ui-btn--sm acc-week-edit"
                    disabled={catalog.loading && !catalog.data}
                    onClick={() => setEditing({
                      week: w.week_number,
                      initial: weekFromGames(chosen.flatMap((g) => {
                        const tier = g.subscription_tier ?? tierOf.get(g.game_id)
                        return tier ? [{ game_id: g.game_id, subscription_tier: tier }] : []
                      })),
                    })}
                  >
                    {t('تعديل ألعاب هالأسبوع', 'Edit this week')}
                  </button>
                )
              })()}
            </div>
            )
          })}
        </div>
      )}
      {editing && (
        <EditWeekModal
          sub={sub}
          week={editing.week}
          initial={editing.initial}
          catalog={catalog.data ?? null}
          catalogLoading={catalog.loading}
          onClose={() => setEditing(null)}
          onSaved={sel.reload}
        />
      )}
    </div>
  )
}

