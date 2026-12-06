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
import { couponsApi, invalidate, ordersApi } from '../../lib/endpoints'
import { ApiError, errorMessage } from '../../lib/api'
import { bookingsLabel, couponDiscount, formatDate, formatPrice, itemsLabel, toNumber } from '../../lib/format'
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


const str = (v: unknown) => (typeof v === 'string' ? v : '')

export default function Checkout() {
  const { t } = usePreferences()
  usePageMeta(t('إتمام الطلب', 'Checkout'), undefined, { noindex: true })

  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const { notify } = useToast()
  const undo = useUndoSend()
  const { items, remove } = useShopActions()
  useCartStockCheck()
  const placing = useRef(false)

  /* ── فاتورة لكل نوع: الإيجار ثم الشراء ── */
  const groups = useMemo(() => buildGroups(items), [items])

  useEffect(() => {
    if (groups.length === 0 && !placing.current) navigate('/cart', { replace: true })
  }, [groups.length, navigate])

  /* ── الحالة ── */
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  /* الاسم والموبايل: react-hook-form + zod. العناوين جاية من السلة وثابتة هون (ما بتتعدل) */
  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { fullName: '', phone: '' },
    shouldFocusError: true,
  })
  const fullName = form.watch('fullName')
  const phone = form.watch('phone')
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

  /* كل لعبة لازم يكون إلها عنوان (إجباري بالنافذة والسلة)؛ إذا ناقص منرجّعو للسلة */
  const missingAddress = groups.some((g) => g.address.trim().length < 3)
  useEffect(() => {
    if (missingAddress && !placing.current) navigate('/cart', { replace: true })
  }, [missingAddress, navigate])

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
  /* المبالغ من الباك (POST /orders/quote) لكل فاتورة: الشراء = سعر اللعبة الحالي × الكمية؛
     الإيجار = رسوم الإيجار + التأمين (25%) − الخصم، والكوبون على أول طلب إيجار بس.
     لحد ما يوصل الرد (أو إذا فشل) منعرض تقدير بنفس المعادلات */
  const coupon = hasRental ? coupons.find((c) => c.code === couponCode) : undefined
  const { quotes, exact: quoteExact, refresh: refreshQuotes } = useOrderQuotes(groups, coupon?.code, !!user && !isAdmin)
  /** مجموع الفاتورة قبل التأمين والخصم: من رد الـ quote إذا وصل، وإلا من أسعار السلة */
  const invoiceSubtotal = (idx: number) => {
    const g = groups[idx]
    const q = quotes[idx]
    if (!q) return groupTotal(g.items)
    return g.mode === 'RENTAL' ? q.rental_fee : q.total_amount
  }
  const purchaseTotal = groups.reduce((s, g, idx) => (g.mode === 'PURCHASE' ? s + invoiceSubtotal(idx) : s), 0)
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

    const addressFor = (own: string) =>
      [
        own,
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
          // السعر اللي شافه الزبون: إذا تغيّر بالسيرفر بيرجع ORDER_PRICE_CHANGED بدل ما ينحسب سعر تاني
          ...(quoteExact && quotes[groups.indexOf(g)]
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
              {groups.map(({ mode, address, items: group }, idx) => {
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
                      <b>{formatPrice(invoiceSubtotal(idx))}</b>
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

              <div className="co-field co-field--full">
                <span>{t('عناوين التوصيل (ثابتة)', 'Delivery addresses (fixed)')}</span>
                <ul className="co-fixed-addresses">
                  {[...new Set(groups.map((g) => g.address))].map((a) => (
                    <li key={a}>📍 {a}</li>
                  ))}
                </ul>
                <small className="co-fixed-note">
                  {t('العنوان محفوظ من السلة وما بيتعدل هون. لتغييره ارجع للسلة.', 'The address comes from your cart and can’t be edited here. Go back to the cart to change it.')}{' '}
                  <Link to="/cart">{t('العودة للسلة', 'Back to cart')}</Link>
                </small>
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
              {[...groups].reverse().map((g) => (
                <div key={`${g.mode}-${g.address}`}>
                  <dt>{g.mode === 'PURCHASE' ? t('إجمالي فاتورة الشراء', 'Purchase invoice total') : t('إجمالي فاتورة الإيجار', 'Rental invoice total')}</dt>
                  <dd>{formatPrice(invoiceSubtotal(groups.indexOf(g)))}</dd>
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