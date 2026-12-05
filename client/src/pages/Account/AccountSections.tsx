import { useMemo, useRef, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, CaretDown, Crown, Heart, Package, Tag, Ticket, Trash } from '@phosphor-icons/react'

import { EmptyState, ErrorState, Pagination } from '../../components/ui/ui'
import { GameGridSkeleton, TableSkeleton } from '../../components/ui/Skeleton'
import { usePreferences } from '../../context/PreferencesContext'
import { useCart } from '../../context/CartContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import { ordersApi, subscriptionsApi, couponsApi } from '../../lib/endpoints'
import type { OrderQuery } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { loadCatalog } from '../Games/Games'
import GameProductCard from '../Games/GameProductCard'
import OrdersTable, { OrderFilters } from '../Orders/OrdersTable'

/* ═══════════════ Types ═══════════════ */
interface Coupon {
  id: number
  code: string
  discount_type: 'PERCENTAGE' | 'FIXED'
  discount_value: number
  status: 'ACTIVE' | 'USED' | 'EXPIRED'
  expires_at: string
  min_order_amount?: number
}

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
          `تم إلغاء الاشتراك. حالة الاسترجاع: ${res.refund_status === 'PENDING' ? 'قيد المعالجة' : res.refund_status === 'COMPLETED' ? 'مكتمل' : 'غير مطلوب'}`,
          `Subscription cancelled. Refund status: ${res.refund_status}`,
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
            return (
              <li key={s.id} className="acc-box">
                <div className="acc-address">
                  <div>
                    <b>
                      {s.package_name}
                      {s.package_kind === 'B2B' && s.cafe_name ? ` — ${s.cafe_name}` : ''}
                      {' '}
                      <span className={`ui-badge ui-badge--${tone}`}>{t(ar, en)}</span>
                    </b>
                    <p>
                      {t('طلب', 'Request')} #{s.id} — {t('الدفع عند التوصيل', 'cash on delivery')} —{' '}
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
                          `اختر ألعابك قبل ${new Date(s.selection_deadline_at).toLocaleDateString()} من صفحة الاشتراكات`,
                          `Pick your games before ${new Date(s.selection_deadline_at).toLocaleDateString()} from the subscriptions page`,
                        )}
                      </p>
                    )}
                    {s.refund_status !== 'NOT_REQUIRED' && (
                      <p className="ui-note">
                        {t(
                          `الاسترجاع: ${s.refund_status} — ${Number(s.refund_amount).toLocaleString('en-US')} ل.س`,
                          `Refund: ${s.refund_status} — ${Number(s.refund_amount).toLocaleString('en-US')} SYP`,
                        )}
                      </p>
                    )}
                  </div>
                  {cancellable && (
                    <div className="acc-address-actions">
                      <button
                        type="button"
                        className="ui-btn ui-btn--danger ui-btn--sm"
                        onClick={() => void cancel(s.id)}
                        disabled={cancellingId === s.id}
                      >
                        {cancellingId === s.id ? t('جارٍ الإلغاء…', 'Cancelling…') : t('إلغاء', 'Cancel')}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/* ═══════════════ كوبوناتي ═══════════════ */
export function AccountCoupons() {
  const { t } = usePreferences()
  const { data, error, loading, reload } = useAsync((signal) => couponsApi.listMine(signal), [])
  const coupons = (data as any)?.items || []

  const statusLabels = {
    ACTIVE: t('نشط', 'Active'),
    USED: t('مستخدم', 'Used'),
    EXPIRED: t('منتهي', 'Expired'),
  }

  const statusColors = {
    ACTIVE: 'success',
    USED: 'muted',
    EXPIRED: 'danger',
  }

  return (
    <section className="ui-card" aria-labelledby="acc-coupons">
      <div className="acc-head">
        <h2 id="acc-coupons">
          <Ticket size={17} aria-hidden="true" /> {t('كوبوناتي', 'My Coupons')}
        </h2>
      </div>

      {loading ? (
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
          text={t('رح تحصل على كوبونات خصم مع كل طلب', 'You will receive discount coupons with each order')}
        />
      ) : (
        <div className="coupons-grid">
          {coupons.map((coupon: Coupon) => (
            <article key={coupon.id} className={`coupon-card coupon-card--${statusColors[coupon.status]}`}>
              <div className="coupon-header">
                <Ticket size={24} weight="duotone" />
                <span className={`coupon-status coupon-status--${statusColors[coupon.status]}`}>
                  {statusLabels[coupon.status]}
                </span>
              </div>
              
              <div className="coupon-code">{coupon.code}</div>
              
              <div className="coupon-discount">
                {coupon.discount_type === 'PERCENTAGE' 
                  ? `${coupon.discount_value}%` 
                  : `${coupon.discount_value.toLocaleString()} ل.س`}
                {' '}
                {t('خصم', 'off')}
              </div>

              {coupon.min_order_amount && (
                <p className="coupon-condition">
                  {t(`الحد الأدنى: ${coupon.min_order_amount.toLocaleString()} ل.س`, `Min: ${coupon.min_order_amount.toLocaleString()} SYP`)}
                </p>
              )}

              <time className="coupon-expiry">
                {t('ينتهي في', 'Expires')} {new Date(coupon.expires_at).toLocaleDateString('ar-SY', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </time>

              {coupon.status === 'ACTIVE' && (
                <button
                  type="button"
                  className="coupon-copy-btn"
                  onClick={() => {
                    navigator.clipboard.writeText(coupon.code)
                    useToast().notify(t('تم نسخ الكود', 'Code copied'))
                  }}
                >
                  {t('نسخ الكود', 'Copy Code')}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}


/* ═══════════════ حجوزاتي (مقاهي) ═══════════════ */
const BOOKINGS_KEY = 'kart-cafe-bookings'

interface CafeBooking {
  id: string
  cafeName: string
  gameName: string
  players: number
  date: string
  slot: string
  name: string
  status: 'confirmed' | 'completed' | 'cancelled'
  createdAt: string
}

function readBookings(): CafeBooking[] {
  try { return JSON.parse(localStorage.getItem(BOOKINGS_KEY) ?? '[]') as CafeBooking[] }
  catch { return [] }
}

const STATUS_LABEL: Record<CafeBooking['status'], { ar: string; en: string; tone: 'gold' | 'success' | 'danger' }> = {
  confirmed:  { ar: 'مؤكد',   en: 'Confirmed', tone: 'gold' },
  completed:  { ar: 'مكتمل',  en: 'Completed', tone: 'success' },
  cancelled:  { ar: 'ملغى',   en: 'Cancelled', tone: 'danger' },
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
  const [bookings, setBookings] = useState<CafeBooking[]>(() => readBookings())
  const [cafeFilter, setCafeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  // فلاتر
  const cafes = [...new Set(bookings.map((b) => b.cafeName))]
  const filtered = bookings.filter((b) => {
    if (cafeFilter && b.cafeName !== cafeFilter) return false
    if (statusFilter && b.status !== statusFilter) return false
    return true
  })
  const total = filtered.length
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  async function handleRemove(id: string) {
    const ok = await confirm({
      title: t('حذف الحجز؟', 'Delete booking?'),
      message: t('رح يُحذف الحجز من قائمتك.', 'This booking will be removed from your list.'),
      confirmLabel: t('حذف', 'Delete'),
      tone: 'danger',
    })
    if (!ok) return
    const updated = bookings.filter((b) => b.id !== id)
    setBookings(updated)
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(updated))
    notify(t('تم حذف الحجز.', 'Booking deleted.'), 'removed')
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
      {bookings.length === 0 ? (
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
                  const s = STATUS_LABEL[b.status] ?? STATUS_LABEL['confirmed']
                  return (
                    <tr key={b.id}>
                      <td className="acc-booking-id">{b.id}</td>
                      <td data-label={t('المقهى', 'Café')}>{b.cafeName}</td>
                      <td data-label={t('الحالة', 'Status')}><span className={`ui-badge ui-badge--${s.tone}`}>{language === 'ar' ? s.ar : s.en}</span></td>
                      <td data-label={t('اللعبة / اللاعبين', 'Game / Players')}>
                        <span>
                          <span className="acc-booking-game">{b.gameName}</span>
                          <small> ({b.players} {t('لاعبين', 'players')})</small>
                        </span>
                      </td>
                      <td data-label={t('التاريخ والوقت', 'Date & Time')} style={{ textAlign: 'end' }}><span dir="ltr">{b.date} • {b.slot}</span></td>
                      <td className="acc-booking-actions">
                        <button
                          type="button"
                          className="acc-booking-detail-btn"
                          onClick={() => void handleRemove(b.id)}
                        >
                          {t('التفاصيل', 'Details')}
                        </button>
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
    </section>
  )
}
