import { useMemo, useRef, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { CalendarCheck, CaretDown, Crown, Heart, Package, Tag, Ticket, Trash } from '@phosphor-icons/react'

import { EmptyState, ErrorState, Pagination } from '../../components/ui/ui'
import { GameGridSkeleton, TableSkeleton } from '../../components/ui/Skeleton'
import { usePreferences } from '../../context/PreferencesContext'
import { useCart } from '../../context/CartContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import { cafeReservationsApi, ordersApi, subscriptionsApi, couponsApi } from '../../lib/endpoints'
import type { CafeReservationStatus, CouponStatus, MyCafeReservation, OrderQuery, Subscription, SubscriptionSelections, SubscriptionWeekSelection } from '../../lib/types'
import { couponDiscount, formatDate, formatPrice, ORDER_STATUS_LABEL } from '../../lib/format'
import { weekFromGames, type WeekPick } from '../../lib/subscriptionDraft'
import { EditWeekModal } from './EditWeekModal'
import { useAsync } from '../../lib/useAsync'
import { loadCatalog } from '../Games/Games'
import GameProductCard from '../Games/GameProductCard'
import OrdersTable, { OrderFilters } from '../Orders/OrdersTable'

/* ═══════════════ طلباتي ═══════════════ */
export function AccountOrders() {
  const { t } = usePreferences()
  const [query, setQuery] = useState<OrderQuery>({ page: 1, limit: 8 })
  const { data, error, loading, reload } = useAsync((signal) => ordersApi.list(query, signal), [query])

  return (
    <section className="ui-card" aria-labelledby="acc-orders">
      <div className="acc-head">
        <h2 id="acc-orders">
          <Package size={17} aria-hidden="true" /> {t('طلباتي', 'My orders')}
        </h2>
      </div>
      <OrderFilters query={query} onChange={setQuery} />
      {loading && !data ? (
        <TableSkeleton rows={4} cols={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<Package size={28} />}
          title={t('ما في طلبات', 'No orders')}
          text={
            query.status || query.order_type
              ? t('ما في طلبات بهالفلاتر.', 'No orders match these filters.')
              : t('لسا ما عملت أي طلب.', "You haven't placed any orders yet.")
          }
          action={
            <Link className="ui-btn" to="/games">
              {t('تصفّح الألعاب', 'Browse games')}
            </Link>
          }
        />
      ) : (
        <>
          <OrdersTable orders={data.items} basePath="/orders" />
          <Pagination page={data.page} total={data.total} limit={data.limit} onChange={(page) => setQuery((q) => ({ ...q, page }))} />
        </>
      )}
    </section>
  )
}

/* ═══════════════ مفضلاتي ═══════════════ */
export function AccountFavorites() {
  const { t } = usePreferences()
  const { favorites } = useCart()
  const catalog = useAsync(() => loadCatalog(), [])

  const catName = useMemo(() => new Map(catalog.data?.categories.map((c) => [c.id, c.name]) ?? []), [catalog.data])
  // بترتيب الإضافة (الأحدث أولاً)، وبنتجاهل أي لعبة انحذفت من المكتبة
  const games = useMemo(() => {
    const byId = new Map(catalog.data?.games.map((g) => [g.id, g]) ?? [])
    return [...favorites].reverse().map((id) => byId.get(id)).filter((g): g is NonNullable<typeof g> => !!g)
  }, [favorites, catalog.data])

  return (
    <section aria-labelledby="acc-favs">
      <div className="acc-head acc-head--bare">
        <h2 id="acc-favs">
          <Heart size={17} weight="fill" aria-hidden="true" /> {t('مفضلاتي', 'My favorites')}
          {favorites.length > 0 && <span className="acc-count">{favorites.length}</span>}
        </h2>
        {games.length > 0 && (
          <Link className="ui-btn ui-btn--ghost ui-btn--sm" to="/games">
            {t('تصفّح المزيد', 'Browse more')}
          </Link>
        )}
      </div>

      {favorites.length === 0 ? (
        <div className="ui-card">
          <EmptyState
            icon={<Heart size={28} />}
            title={t('ما في ألعاب بالمفضلة', 'No favorites yet')}
            text={t('اكبس ♡ على أي لعبة لتلاقيها هون بسرعة.', 'Tap ♡ on any game to keep it here.')}
            action={
              <Link className="ui-btn" to="/games">
                {t('تصفّح الألعاب', 'Browse games')}
              </Link>
            }
          />
        </div>
      ) : catalog.loading && !catalog.data ? (
        <GameGridSkeleton count={Math.min(favorites.length, 4)} />
      ) : catalog.error ? (
        <ErrorState error={catalog.error} onRetry={catalog.reload} />
      ) : (
        <div className="acc-fav-grid">
          {games.map((g) => (
            <GameProductCard key={g.id} game={g} categoryName={catName.get(g.category_id)} rating={catalog.data?.ratings.get(g.id)} />
          ))}
        </div>
      )}
      <p className="acc-footnote">
        {t('المفضلة محفوظة على هالجهاز.', 'Favorites are saved on this device.')}
      </p>
    </section>
  )
}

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
                          `أول توصيل: ${new Date(s.first_delivery_at).toLocaleDateString()}`,
                          `First delivery: ${new Date(s.first_delivery_at).toLocaleDateString()}`,
                        )}
                      </p>
                    )}
                    {s.selection_deadline_at && s.status === 'APPROVED' && (
                      <p className="ui-note">
                        {t(
                          `اختر ألعابك قبل ${new Date(s.selection_deadline_at).toLocaleDateString()} من زر «اختر ألعاب الأسابيع الأربعة» تحت`,
                          `Pick your games before ${new Date(s.selection_deadline_at).toLocaleDateString()} from the button below`,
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


/* ═══════════════ حجوزاتي (مقاهي) ═══════════════
 * من السيرفر: GET /cafe-reservations/me (الأحدث أولاً)
 */
const STATUS_LABEL: Record<CafeReservationStatus, { ar: string; en: string; tone: 'gold' | 'success' | 'danger' }> = {
  CONFIRMED: { ar: 'مؤكد',   en: 'Confirmed', tone: 'gold' },
  COMPLETED: { ar: 'مكتمل',  en: 'Completed', tone: 'success' },
  CANCELLED: { ar: 'ملغى',   en: 'Cancelled', tone: 'danger' },
}

const bookingStatus = (status: string) =>
  STATUS_LABEL[status as CafeReservationStatus] ?? { ar: status, en: status, tone: 'neutral' as const }

/** الإلغاء بس لحجز مؤكد لسا ما بلّش (المواعيد بتوقيت دمشق، +03:00). السيرفر كمان بيرفض قبل الموعد بأقل من ساعتين */
function canCancelBooking(b: MyCafeReservation) {
  if (b.status !== 'CONFIRMED') return false
  const startsAt = new Date(`${b.date}T${b.start_time.slice(0, 5)}:00+03:00`).getTime()
  return Number.isFinite(startsAt) && startsAt > Date.now()
}

/* ── نافذة تفاصيل الحجز ── */
function BookingDetails({ booking: b, onClose, onCancel }: {
  booking: MyCafeReservation
  onClose: () => void
  onCancel?: () => void
}) {
  const { t, language } = usePreferences()
  const s = bookingStatus(b.status)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="kc-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="kc-dialog" role="dialog" aria-modal="true" aria-labelledby="bk-details-title">
        <span className="kc-icon" aria-hidden="true">
          <CalendarCheck size={24} />
        </span>
        <h2 id="bk-details-title">{t(`حجز #${b.id}`, `Booking #${b.id}`)}</h2>
        <dl className="ui-dl" style={{ marginTop: 'var(--space-4)', textAlign: 'start' }}>
          <dt>{t('المقهى', 'Café')}</dt>
          <dd>{b.cafe_name}</dd>
          {b.cafe_address && (
            <>
              <dt>{t('العنوان', 'Address')}</dt>
              <dd>{b.cafe_address}</dd>
            </>
          )}
          <dt>{t('اللعبة', 'Game')}</dt>
          <dd>{b.game_name}</dd>
          <dt>{t('التاريخ', 'Date')}</dt>
          <dd dir="ltr">{b.date}</dd>
          <dt>{t('الوقت', 'Time')}</dt>
          <dd dir="ltr">{b.end_time ? `${b.start_time} - ${b.end_time}` : b.start_time}</dd>
          <dt>{t('عدد اللاعبين', 'Players')}</dt>
          <dd>{b.players_count}</dd>
          <dt>{t('باسم', 'Name')}</dt>
          <dd>{b.customer_name}</dd>
          <dt>{t('الحالة', 'Status')}</dt>
          <dd><span className={`ui-badge ui-badge--${s.tone}`}>{language === 'ar' ? s.ar : s.en}</span></dd>
        </dl>
        <div className="kc-actions" style={onCancel ? undefined : { gridTemplateColumns: '1fr' }}>
          {onCancel && (
            <button type="button" className="kc-btn kc-btn--confirm kc-btn--danger" onClick={onCancel}>
              {t('إلغاء الحجز', 'Cancel booking')}
            </button>
          )}
          <button type="button" className="kc-btn kc-btn--cancel" onClick={onClose} autoFocus>
            {t('سكّر', 'Close')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

const PAGE_SIZE = 10

/* ── Custom Select للحجوزات ── */
function BookingSelect({
  value, onChange, options,
}: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === value) ?? options[0]

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  return (
    <div className="bk-select" ref={ref}>
      <button
        type="button"
        className={`bk-select-btn${open ? ' open' : ''}`}
        onClick={() => setOpen((o) => !o)}
      >
        {selected.label}
        <CaretDown size={12} weight="bold" className={`bk-select-caret${open ? ' flipped' : ''}`} />
      </button>
      {open && (
        <ul className="bk-select-list">
          {options.map((o) => (
            <li
              key={o.value}
              className={`bk-select-item${o.value === value ? ' active' : ''}`}
              onMouseDown={() => { onChange(o.value); setOpen(false) }}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AccountBookings() {
  const { t, language } = usePreferences()
  const confirm = useConfirm()
  const { notify } = useToast()
  const { data, error, loading, reload } = useAsync((signal) => cafeReservationsApi.mine(signal), [])
  const bookings = data ?? []
  const [details, setDetails] = useState<MyCafeReservation | null>(null)
  const [cancellingId, setCancellingId] = useState<number | null>(null)
  const [cafeFilter, setCafeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  // فلاتر
  const cafes = [...new Set(bookings.map((b) => b.cafe_name))]
  const filtered = bookings.filter((b) => {
    if (cafeFilter && b.cafe_name !== cafeFilter) return false
    if (statusFilter && b.status !== statusFilter) return false
    return true
  })
  const total = filtered.length
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  /* إلغاء حجز (PATCH /cafe-reservations/:id/cancel) بعد خطوة تأكيد */
  async function handleCancel(b: MyCafeReservation) {
    setDetails(null)
    const ok = await confirm({
      title: t('إلغاء الحجز؟', 'Cancel booking?'),
      message: t(
        `رح يتلغى حجز «${b.game_name}» بـ ${b.cafe_name} يوم ${b.date} الساعة ${b.start_time}. فيك تلغي لحد ساعتين قبل الموعد.`,
        `Your booking for “${b.game_name}” at ${b.cafe_name} on ${b.date} at ${b.start_time} will be cancelled. You can cancel up to 2 hours before it starts.`,
      ),
      confirmLabel: t('إلغاء الحجز', 'Cancel booking'),
      cancelLabel: t('خليه', 'Keep it'),
      tone: 'danger',
    })
    if (!ok) return
    setCancellingId(b.id)
    try {
      await cafeReservationsApi.cancel(b.id)
      notify(t('تم إلغاء الحجز.', 'Booking cancelled.'))
      reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <section className="ui-card" aria-labelledby="acc-bookings">
      {/* Header + فلاتر */}
      <div className="acc-head">
        <h2 id="acc-bookings">
          <CalendarCheck size={17} weight="duotone" /> {t('حجوزاتي', 'My bookings')}
        </h2>
        <div className="acc-booking-filters">
          <BookingSelect
            value={cafeFilter}
            onChange={(v) => { setCafeFilter(v); setPage(1) }}
            options={[
              { value: '', label: `☕ ${t('كل المقاهي', 'All cafés')}` },
              ...cafes.map((c) => ({ value: c, label: c })),
            ]}
          />
          <BookingSelect
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1) }}
            options={[
              { value: '', label: `${t('كل الحالات', 'All statuses')} ▾` },
              ...Object.entries(STATUS_LABEL).map(([k, v]) => ({
                value: k,
                label: language === 'ar' ? v.ar : v.en,
              })),
            ]}
          />
        </div>
      </div>

      {/* الجدول */}
      {loading && !data ? (
        <TableSkeleton rows={3} cols={5} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck size={28} />}
          title={t('ما في حجوزات', 'No bookings yet')}
          text={t('لما تحجز لعبة بمقهى، رح تظهر هون.', "When you book a game at a café, it'll appear here.")}
          action={<Link className="ui-btn" to="/cafes">{t('شوف المقاهي', 'Browse cafés')}</Link>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck size={28} />}
          title={t('ما في حجوزات بهالفلاتر', 'No bookings match these filters')}
        />
      ) : (
        <>
          <div className="acc-booking-table-wrap">
            <table className="acc-booking-table">
              <thead>
                <tr>
                  <th>{t('رقم الحجز', 'Booking #')}</th>
                  <th>{t('المقهى', 'Café')}</th>
                  <th>{t('الحالة', 'Status')}</th>
                  <th>{t('اللعبة / اللاعبين', 'Game / Players')}</th>
                  <th>{t('التاريخ والوقت', 'Date & Time')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {slice.map((b) => {
                  const s = bookingStatus(b.status)
                  return (
                    <tr key={b.id}>
                      <td className="acc-booking-id">#{b.id}</td>
                      <td data-label={t('المقهى', 'Café')}>{b.cafe_name}</td>
                      <td data-label={t('الحالة', 'Status')}><span className={`ui-badge ui-badge--${s.tone}`}>{language === 'ar' ? s.ar : s.en}</span></td>
                      <td data-label={t('اللعبة / اللاعبين', 'Game / Players')}>
                        <span>
                          <span className="acc-booking-game">{b.game_name}</span>
                          <small> ({b.players_count} {t('لاعبين', 'players')})</small>
                        </span>
                      </td>
                      <td data-label={t('التاريخ والوقت', 'Date & Time')} style={{ textAlign: 'end' }}><span dir="ltr">{b.date} • {b.start_time}</span></td>
                      <td className="acc-booking-actions">
                        <button
                          type="button"
                          className="acc-booking-detail-btn"
                          onClick={() => setDetails(b)}
                        >
                          {t('التفاصيل', 'Details')}
                        </button>
                        {canCancelBooking(b) && (
                          <button
                            type="button"
                            className="ui-btn ui-btn--danger ui-btn--sm"
                            onClick={() => void handleCancel(b)}
                            disabled={cancellingId === b.id}
                          >
                            {cancellingId === b.id ? t('جارٍ الإلغاء…', 'Cancelling…') : t('إلغاء الحجز', 'Cancel booking')}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="acc-booking-pag">
              <button className="ui-btn ui-btn--ghost ui-btn--sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                → {t('السابق', 'Prev')}
              </button>
              <span>{t(`صفحة ${page} من ${pages}`, `Page ${page} of ${pages}`)}</span>
              <button className="ui-btn ui-btn--ghost ui-btn--sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>
                {t('التالي', 'Next')} ←
              </button>
            </div>
          )}
        </>
      )}

      {details && (
        <BookingDetails
          booking={details}
          onClose={() => setDetails(null)}
          onCancel={canCancelBooking(details) ? () => void handleCancel(details) : undefined}
        />
      )}
    </section>
  )
}
