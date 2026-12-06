import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Info } from '@phosphor-icons/react'
import { FormError } from '../../components/ui/ui'
import { useAuth } from '../../context/AuthContext'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import { useToast } from '../../context/ToastContext'
import { useCartStockCheck, useShopActions } from '../../lib/useShopActions'
import { addressesApi, couponsApi, invalidate, ordersApi } from '../../lib/endpoints'
import { ApiError, errorMessage } from '../../lib/api'
import { bookingsLabel, couponDiscount, formatDate, formatPrice, itemsLabel, toNumber } from '../../lib/format'
import { formatAddress } from '../Account/AddressForm'
import type { CreateOrderInput, MyCoupon, OrderType } from '../../lib/types'
import type { CartItem } from '../../context/CartContext'
import { usePreferences } from '../../context/PreferencesContext'
import { usePageMeta } from '../../lib/usePageMeta'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import { checkoutSchema, type CheckoutValues } from './checkoutSchema'
import Field from '../../components/ui/Field'
import { estimateRental, useOrderQuotes } from '../../lib/orderQuote'
import { MAX_ADVANCE_DAYS, MAX_RENTAL_DAYS, addDays, buildGroups, estimateCouponOff, groupTotal, isoDate, lineSubtotal } from './checkoutMath'
import './Checkout.css'

/* ── قواعد الإيجار عند الباك: البدء خلال 7 أيام، المدة 1..30 يوم ── */


const CITIES = [
  'دمشق', 'ريف دمشق', 'حلب', 'حمص', 'حماة', 'اللاذقية', 'طرطوس',
  'درعا', 'السويداء', 'القنيطرة', 'إدلب', 'دير الزور', 'الرقة', 'الحسكة',
]

const str = (v: unknown) => (typeof v === 'string' ? v : '')

export default function Checkout() {
  const { t } = usePreferences()
  usePageMeta(t('إتمام الطلب', 'Checkout'), undefined, { noindex: true })

  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const { notify } = useToast()
  const undo = useUndoSend()
  const { items, remove, address: cartAddress } = useShopActions()
  useCartStockCheck()
  const placing = useRef(false)

  /* ── فاتورة لكل نوع: الإيجار ثم الشراء ── */
  const groups = useMemo(() => buildGroups(items), [items])

  useEffect(() => {
    if (groups.length === 0 && !placing.current) navigate('/cart', { replace: true })
  }, [groups.length, navigate])

  /* ── الحالة ── */
  const [city, setCity] = useState(CITIES[0])
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  /* الاسم والموبايل والعنوان: react-hook-form + zod (العنوان العام مطلوب بس للألعاب اللي ما إلها عنوان بالسلة) */
  const needsDetail = groups.some((g) => !g.address)
  const form = useForm<CheckoutValues>({
    resolver: (values, ctx, opts) => zodResolver(checkoutSchema(needsDetail))(values, ctx, opts),
    defaultValues: { fullName: '', phone: '', detail: cartAddress },
    shouldFocusError: true,
  })
  const fullName = form.watch('fullName')
  const phone = form.watch('phone')
  const detail = form.watch('detail')
  const fieldErrors = form.formState.errors
  const [submitting, setSubmitting] = useState(false)

  const today = isoDate(new Date())
  const startOf = (i: CartItem) => i.deliveryDate || today

  /* ── تعبئة الاسم والموبايل من حساب المستخدم ── */
  useEffect(() => {
    if (!user) return
    const p = user as unknown as Record<string, unknown>
    if (!form.getValues('fullName')) form.setValue('fullName', str(p.full_name) || str(p.name))
    if (!form.getValues('phone')) form.setValue('phone', str(p.phone))
  }, [user, form])

  /* ── تعبئة المدينة والعنوان من أول عنوان محفوظ (بدون قائمة اختيار) ── */
  useEffect(() => {
    if (!user || isAdmin) return
    const ctrl = new AbortController()
    addressesApi
      .list(ctrl.signal)
      .then((list) => {
        const first = list[0]
        if (first) {
          if (!form.getValues('detail').trim()) form.setValue('detail', formatAddress(first))
          if (CITIES.includes(first.city)) setCity(first.city)
        }
      })
      .catch(() => undefined)
    return () => ctrl.abort()
  }, [user, isAdmin, form])

  /* ── كوبونات الإيجار (GET /coupons/me): بس المتاحة هلق واللي بتنطبق على الإيجار.
     الكوبون بينبعت مع طلب الإيجار بس (coupon_code)، والشراء بدون كوبون ── */
  const hasRental = groups.some((g) => g.mode === 'RENTAL')
  const [coupons, setCoupons] = useState<MyCoupon[]>([])
  const [couponCode, setCouponCode] = useState('')
  const [couponsNonce, setCouponsNonce] = useState(0)

  useEffect(() => {
    if (!user || isAdmin || !hasRental) return
    const ctrl = new AbortController()
    couponsApi
      .listMine(ctrl.signal)
      .then((list) => {
        if (ctrl.signal.aborted) return
        const usable = list.filter((c) => c.status === 'AVAILABLE' && c.applicable_to !== 'PURCHASE')
        setCoupons(usable)
        setCouponCode((cur) => (usable.some((c) => c.code === cur) ? cur : ''))
      })
      .catch(() => undefined)
    return () => ctrl.abort()
  }, [user, isAdmin, hasRental, couponsNonce])

  /* ── حسابات السعر ── */
  const purchaseTotal = groupTotal(items.filter((i) => i.mode === 'PURCHASE'))
  /* المبالغ من الباك (POST /orders/quote): رسوم الإيجار + التأمين (25%) − الخصم؛ الكوبون على أول طلب إيجار بس.
     لحد ما يوصل الرد (أو إذا فشل) منعرض تقدير بنفس المعادلات */
  const coupon = hasRental ? coupons.find((c) => c.code === couponCode) : undefined
  const { quotes, exact: quoteExact, refresh: refreshQuotes } = useOrderQuotes(groups, coupon?.code, !!user && !isAdmin)
  const couponIdx = groups.findIndex((g) => g.mode === 'RENTAL')
  const rentalQuotes = groups.map((g, idx) => {
    if (g.mode !== 'RENTAL') return null
    const est = idx === couponIdx && coupon ? estimateCouponOff(groupTotal(g.items), coupon) : 0
    return quotes[idx] ?? estimateRental(g.items, est)
  })
  const depositTotal = rentalQuotes.reduce((s, q) => s + (q?.security_deposit_total ?? 0), 0)
  const couponOff = rentalQuotes.reduce((s, q) => s + (q?.discount_amount ?? 0), 0)
  const grandTotal = purchaseTotal + rentalQuotes.reduce((s, q) => s + (q?.total_amount ?? 0), 0)

  const durationLabel = (days: number) => {
    if (days % 7 !== 0) return t(`${days} يوم`, `${days} days`)
    const w = days / 7
    if (w === 1) return t('1 أسبوع', '1 week')
    if (w === 2) return t('أسبوعين', '2 weeks')
    return t(`${w} أسابيع`, `${w} weeks`)
  }

  /* ── تأكيد الطلبات: طلب مستقل لكل فاتورة ── */
  async function placeOrders() {
    setError(null)

    // كل الحقول مع بعض: بتظهر كل الأخطاء مرة وحدة تحت حقولها، والتركيز على أول حقل خاطئ
    if (!(await form.trigger(undefined, { shouldFocus: true }))) return

    const rental = { items: groups.filter((g) => g.mode === 'RENTAL').flatMap((g) => g.items) }
    const bad = rental.items.find((i) => i.days < 1 || i.days > MAX_RENTAL_DAYS)
    if (bad)
      return setError(t(
        `مدة إيجار ${bad.name} لازم تكون بين يوم و ${MAX_RENTAL_DAYS} يوم.`,
        `Rental duration for ${bad.name} must be between 1 and ${MAX_RENTAL_DAYS} days.`,
      ))

    const noDate = rental.items.find((i) => !i.deliveryDate)
    if (noDate)
      return setError(t(
        `اختر تاريخ توصيل ${noDate.name} من السلة.`,
        `Choose a delivery date for ${noDate.name} in the cart.`,
      ))

    const maxStart = addDays(today, MAX_ADVANCE_DAYS)
    const badStart = rental.items.find((i) => startOf(i) < today || startOf(i) > maxStart)
    if (badStart)
      return setError(t(
        `تاريخ توصيل ${badStart.name} لازم يكون بين ${today} و ${maxStart}. عدّله من السلة.`,
        `Delivery date for ${badStart.name} must be between ${today} and ${maxStart}. Edit it in the cart.`,
      ))

    const fallback = detail.trim().includes(city) ? detail.trim() : `${city} - ${detail.trim()}`
    const addressFor = (own: string) =>
      [
        own || fallback,
        notes.trim() && `${t('ملاحظات', 'Notes')}: ${notes.trim()}`,
        `${fullName.trim()} - ${phone.trim()}`,
      ]
        .filter(Boolean)
        .join(' | ')
    // الكوبون بينطبق على أول طلب إيجار بس
    const couponGroup = groups.find((g) => g.mode === 'RENTAL')

    undo.start(() => void (async () => {
    setSubmitting(true)
    placing.current = true
    const created: { mode: OrderType; id: number | string }[] = []
    let failing: (typeof groups)[number] | undefined
    try {
      for (const g of groups) {
        failing = g
        const input: CreateOrderInput = {
          order_type: g.mode,
          address: addressFor(g.address),
          ...(g === couponGroup && coupon ? { coupon_code: coupon.code } : {}),
          ...(g.mode === 'RENTAL' && quoteExact && quotes[groups.indexOf(g)]
            ? { expected_total_amount: quotes[groups.indexOf(g)]!.total_amount }
            : {}),
          items: g.items.map((i) => ({
            game_id: i.gameId,
            quantity: i.quantity,
            ...(g.mode === 'RENTAL'
              ? {
                  rental_duration: i.days,
                  requested_start_date: startOf(i),
                  requested_end_date: addDays(startOf(i), i.days),
                }
              : {}),
          })),
        }
        const order = await ordersApi.create(input)
        created.push({ mode: g.mode, id: order.id })
        g.items.forEach((i) => remove(i.key))
      }
      invalidate('games')
      notify(
        created.length > 1
          ? t(`تم إصدار ${created.length} فواتير بنجاح 🎉`, `${created.length} invoices were issued 🎉`)
          : t(`تم إرسال طلبك رقم #${created[0].id} 🎉`, `Order #${created[0].id} placed 🎉`),
      )
      navigate(created.length === 1 ? `/orders/${created[0].id}` : '/orders', { replace: true })
    } catch (err) {
      placing.current = false
      if (created.length > 0) invalidate('games')
      // السعر تغيّر بين العرض والتأكيد: منحدّث المبالغ وبيراجعها الزبون
      if (err instanceof ApiError && err.status === 409 && !/stock|coupon/i.test(err.raw ?? '') && /total|price|amount|changed/i.test(err.raw ?? '')) {
        refreshQuotes()
        setError(t('تغيّر السعر. حدّثنا المبالغ، راجعها وأكّد الطلب من جديد.', 'The price changed. Amounts were refreshed; review them and confirm again.'))
        return
      }
      // الكوبون انرفض (مستخدم، منتهي، الحد الأدنى…): منشيله ومنحدّث القائمة، والرسالة بالعربي من الباك
      if (err instanceof ApiError && /coupon/i.test(err.raw ?? '')) {
        setCouponCode('')
        setCouponsNonce((n) => n + 1)
      }
      const why = orderError(err, failing)
      setError(
        created.length > 0
          ? t(`تم إصدار جزء من الفواتير، لكن فشل الباقي: ${why}`, `Some invoices were issued, but the rest failed: ${why}`)
          : why,
      )
    } finally {
      setSubmitting(false)
    }
    })())
  }

  /** الباك إند بيرجّع «Insufficient stock for game 133 …»: منحكيها بالعربي مع اسم اللعبة بدل رقمها */
  function orderError(err: unknown, group?: (typeof groups)[number]) {
    const raw = err instanceof ApiError ? err.raw ?? '' : ''
    const id = /^Insufficient stock for game (\d+)/i.exec(raw)?.[1]
    const name = id ? group?.items.find((i) => i.gameId === Number(id))?.name : undefined
    if (!name) return errorMessage(err)
    return group?.mode === 'RENTAL'
      ? t(
          `ما في نسخ كافية من «${name}» بالتواريخ اللي اخترتها. خفّف الكمية أو غيّر تاريخ التوصيل.`,
          `Not enough copies of "${name}" for the dates you picked. Lower the quantity or change the delivery date.`,
        )
      : t(`ما في نسخ كافية من «${name}» للشراء هلق. خفّف الكمية.`, `Not enough copies of "${name}" to buy right now. Lower the quantity.`)
  }

  if (groups.length === 0) return null

  const two = groups.length > 1

  return (
    <main className="co-page">
      {undo.dialog}
      {/* ══ الرأس ══ */}
      <header className="co-head">
        <div className="co-head-text">
          <span className="co-eyebrow">⚡ {t('إتمام سريع بواجهة واحدة بدون تكرار', 'One-page checkout, no repeats')}</span>
          <h1>{t('إتمام الطلب والدفع', 'Checkout & payment')}</h1>
          <p>
            {groups.length > 2
              ? t(`سيتم إصدار ${groups.length} فواتير منفصلة (حسب النوع وعنوان التوصيل)`, `${groups.length} separate invoices will be issued (by type and delivery address)`)
              : two
              ? t('سيتم إصدار فاتورتين منفصلتين (#PUR للشراء + #RNT للإيجار)', 'Two separate invoices will be issued (#PUR for purchase + #RNT for rental)')
              : t('سيتم إصدار فاتورة واحدة لطلبك', 'One invoice will be issued for your order')}
          </p>
        </div>
        <Link to="/cart" className="co-back">
          <ArrowRight size={15} weight="bold" />
          {t('تعديل السلة', 'Edit cart')}
        </Link>
      </header>

      <div className="co-layout">
        {/* ══ العمود الأيمن ══ */}
        <div className="co-main">
          {/* ── 1. معاينة الفواتير ── */}
          <section className="co-card" aria-labelledby="co-preview-title">
            <div className="co-card-head">
              <h2 id="co-preview-title">{t('1. معاينة الفواتير المنفصلة', '1. Invoice preview')}</h2>
              <span className="co-pill co-pill--outline">
                {groups.length > 2 ? t('فواتير مستقلة', 'Separate invoices') : two ? t('فاتورتين مستقلتين', 'Two separate invoices') : t('فاتورة واحدة', 'One invoice')} ({groups.length})
              </span>
            </div>

            <div className="co-previews">
              {groups.map(({ mode, address, items: group }) => {
                const isRental = mode === 'RENTAL'
                return (
                  <article key={`${mode}-${address}`} className={`co-inv ${isRental ? 'is-rental' : 'is-purchase'}`}>
                    <div className="co-inv-top">
                      <h3>
                        <span>{isRental ? '🎲' : '🛍️'}</span>{' '}
                        {isRental ? t('فاتورة الإيجار', 'Rental invoice') : t('فاتورة الشراء', 'Purchase invoice')}
                      </h3>
                      <span className="co-pill">
                        {isRental ? bookingsLabel(group.length) : itemsLabel(group.length)}
                      </span>
                    </div>

                    {address && <p className="co-inv-address">📍 {address}</p>}

                    <ul className="co-inv-lines">
                      {group.map((i) => (
                        <li key={i.key}>
                          <span className="co-inv-name">
                            {i.image ? <img width={48} height={48} className="co-inv-thumb" src={i.image} alt="" loading="lazy" /> : <span>🏝️</span>} {i.name}{' '}
                            {isRental ? `(${durationLabel(i.days)})` : `× ${i.quantity}`}
                            {isRental && i.quantity > 1 ? ` × ${i.quantity}` : ''}
                          </span>
                          <b>{formatPrice(lineSubtotal(i))}</b>
                        </li>
                      ))}
                    </ul>

                    <div className="co-inv-total">
                      <span>{isRental ? t('مجموع الإيجار:', 'Rental total:') : t('مجموع الشراء:', 'Purchase total:')}</span>
                      <b>{formatPrice(groupTotal(group))}</b>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>

          {/* ── 2. بيانات التوصيل ── */}
          <section className="co-card" aria-labelledby="co-delivery-title">
            <div className="co-card-head">
              <h2 id="co-delivery-title">{t('2. بيانات التوصيل الموحدة', '2. Delivery details')}</h2>
            </div>

            <div className="co-form">
              <Field className="co-field" errorClassName="co-field-error" label={t('الاسم الكامل *', 'Full name *')} error={fieldErrors.fullName?.message}>
                {(c) => <input type="text" {...c} {...form.register('fullName', { onChange: () => form.clearErrors('fullName') })} maxLength={80} autoComplete="name" />}
              </Field>

              <Field className="co-field" errorClassName="co-field-error" label={t('رقم الموبايل *', 'Mobile number *')} error={fieldErrors.phone?.message}>
                {(c) => <input type="tel" inputMode="tel" {...c} {...form.register('phone', { onChange: () => form.clearErrors('phone') })} maxLength={20} autoComplete="tel" />}
              </Field>

              <div className="co-form-row">
                <div className="co-field">
                  <span>{t('المدينة *', 'City *')}</span>
                  <CustomSelect
                    value={city}
                    onChange={setCity}
                    options={CITIES.map((c) => ({ value: c, label: c }))}
                    placeholder={t('اختر المدينة', 'Select city')}
                    ariaLabel={t('المدينة', 'City')}
                  />
                </div>

                <Field className="co-field" errorClassName="co-field-error" label={t('العنوان التفصيلي *', 'Detailed address *')} error={fieldErrors.detail?.message}>
                  {(c) => <input type="text" {...c} {...form.register('detail', { onChange: () => form.clearErrors('detail') })} maxLength={300} autoComplete="street-address" placeholder={t('مثال: المزة، بناء 12، طابق 3', 'e.g. Mazzeh, Building 12, Floor 3')} />}
                </Field>
              </div>

              <label className="co-field co-field--full">
                <span>{t('ملاحظات لمندوب التوصيل (اختياري)', 'Notes for the courier (optional)')}</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={150}
                  placeholder={t('مثال: الاتصال قبل الوصول بـ 10 دقائق', 'e.g. Call 10 minutes before arriving')}
                />
              </label>
            </div>
          </section>
        </div>

        {/* ══ العمود الأيسر ══ */}
        <aside className="co-side">
          {/* ── ملخص الدفع ── */}
          <section className="co-card" aria-labelledby="co-summary-title">
            <h2 id="co-summary-title" className="co-card-title co-card-title--line">
              {t('ملخص الدفع النهائي', 'Final payment summary')}
            </h2>

            <dl className="co-summary-lines">
              {[...groups].reverse().map(({ mode, address, items: group }) => (
                <div key={`${mode}-${address}`}>
                  <dt>{mode === 'PURCHASE' ? t('إجمالي فاتورة الشراء', 'Purchase invoice total') : t('إجمالي فاتورة الإيجار', 'Rental invoice total')}</dt>
                  <dd>{formatPrice(groupTotal(group))}</dd>
                </div>
              ))}
              {depositTotal > 0 && (
                <div>
                  <dt>{t('تأمين مسترد عند الإرجاع (25% من الإيجار)', 'Refundable deposit (25% of rental)')}</dt>
                  <dd>{formatPrice(depositTotal)}</dd>
                </div>
              )}
              {coupon && couponOff > 0 && (
                <div>
                  <dt>{quoteExact ? t(`خصم الكوبون ${coupon.code}`, `Coupon ${coupon.code} discount`) : t(`خصم الكوبون ${coupon.code} (تقديري)`, `Coupon ${coupon.code} discount (estimate)`)}</dt>
                  <dd>− {formatPrice(couponOff)}</dd>
                </div>
              )}
            </dl>

            {user && !isAdmin && hasRental && coupons.length > 0 && (
              <div className="co-field" style={{ marginBottom: 'var(--space-4)' }}>
                <span>{two ? t('كوبون خصم (على فاتورة الإيجار بس)', 'Discount coupon (rental invoice only)') : t('كوبون خصم', 'Discount coupon')}</span>
                <CustomSelect
                  value={couponCode}
                  onChange={setCouponCode}
                  ariaLabel={t('كوبون خصم', 'Discount coupon')}
                  placeholder={t('بدون كوبون', 'No coupon')}
                  options={[
                    { value: '', label: t('بدون كوبون', 'No coupon') },
                    ...coupons.map((c) => {
                      const min = toNumber(c.min_order_amount)
                      const hint = [
                        min > 0 ? t(`الحد الأدنى ${formatPrice(min)}`, `Min ${formatPrice(min)}`) : '',
                        c.expires_at ? t(`ينتهي ${formatDate(c.expires_at)}`, `Expires ${formatDate(c.expires_at)}`) : '',
                      ].filter(Boolean).join(' · ')
                      return {
                        value: c.code,
                        label: `${c.code} · ${couponDiscount(c)} ${t('خصم', 'off')}`,
                        ...(hint ? { hint } : {}),
                      }
                    }),
                  ]}
                />
              </div>
            )}

            <div className="co-summary-total">
              <span>{t('المجموع النهائي المستحق:', 'Total due:')}</span>
              <strong>{formatPrice(grandTotal)}</strong>
            </div>

            {error && <FormError message={error} />}

            {!user ? (
              <div className="co-auth">
                <p className="ui-note">
                  <Info size={14} /> {t('لازم تسجّل دخول لتأكيد الطلب.', 'You must be logged in to place an order.')}
                </p>
                <Link className="co-btn-submit" to="/login?next=/checkout">
                  {t('تسجيل الدخول', 'Log in')}
                </Link>
              </div>
            ) : isAdmin ? (
              <p className="ui-note">
                <Info size={14} /> {t('حسابات الإدارة ما بتقدر تبعت طلبات.', "Admin accounts can't place orders.")}
              </p>
            ) : (
              <button type="button" className="co-btn-submit" disabled={submitting} onClick={placeOrders}>
                {submitting
                  ? t('جارٍ الإرسال...', 'Placing order...')
                  : two
                    ? t('تأكيد وإصدار الفواتير', 'Confirm & issue invoices')
                    : t('تأكيد وإصدار الفاتورة', 'Confirm & issue invoice')}
              </button>
            )}
          </section>
        </aside>
      </div>
    </main>
  )
}