import { DEPOSIT_RATE } from '../../lib/orderQuote'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { CaretDown, CaretUp, ShieldCheck, ShoppingCartSimple, X } from '@phosphor-icons/react'
import { formatDay, formatPrice, toNumber } from '../../lib/format'
import { isoDate } from '../../pages/Checkout/checkoutMath'
import CustomSelect from '../CustomSelect/CustomSelect'
import { useShopActions } from '../../lib/useShopActions'
import { useAuth } from '../../context/AuthContext'
import { addressesApi } from '../../lib/endpoints'
import { formatAddress } from '../../pages/Account/AddressForm'
import type { Address } from '../../lib/types'
import { usePreferences } from '../../context/PreferencesContext'
import { maxQtyOf, type CartGame } from '../../context/CartContext'
import type { OrderType } from '../../lib/types'
import './AddToCartPopup.css'

/* ── ثوابت: مصدر واحد للأرقام اللي بتظهر بأكتر من مكان ── */
const MAX_QTY = 99
const MAX_RENT_DAYS = 30 // الباك بيسمح حتى 30 يوم (MAX_RENTAL_DAYS)
const MAX_PICKUP_DAYS = 7
const DAY_OPTIONS = [1, 2, 3, 5, 7, 10, 14, 21, 28, 30].filter((d) => d <= MAX_RENT_DAYS)

interface Props {
  game: CartGame & { name: string }
  mode: OrderType
  onClose: () => void
}

/* ═══ عداد الكمية (نفس التصميم للشراء والإيجار) ═══ */
interface QuantityFieldProps {
  label: string
  value: number
  onChange: (n: number) => void
  incLabel: string
  decLabel: string
  /** أقصى كمية (النسخ المتوفرة) */
  max: number
  /** ملاحظة بتظهر لما توصل الكمية للحد */
  maxNote: string
}

function QuantityField({ label, value, onChange, incLabel, decLabel, max, maxNote }: QuantityFieldProps) {
  const labelId = useId()
  const set = (n: number) => onChange(Math.min(max, Math.max(1, n)))

  return (
    <div className="acp-field acp-qty-field">
      <span className="acp-field-label" id={labelId}>{label}</span>

      <div className="acp-stepper" role="group" aria-labelledby={labelId}>
        <span className="acp-stepper-value" aria-live="polite">{value}</span>

        <div className="acp-stepper-btns">
          <button type="button" className="acp-stepper-btn" onClick={() => set(value + 1)} disabled={value >= max} aria-label={incLabel}>
            <CaretUp size={14} weight="bold" />
          </button>
          <button type="button" className="acp-stepper-btn" onClick={() => set(value - 1)} disabled={value <= 1} aria-label={decLabel}>
            <CaretDown size={14} weight="bold" />
          </button>
        </div>
      </div>
      {value >= max && max < MAX_QTY && <span className="acp-qty-note">{maxNote}</span>}
    </div>
  )
}

/* ═══ الـ Popup ═══ */
export default function AddToCartPopup({ game, mode, onClose }: Props) {
  const { t } = usePreferences()
  const { addToCart } = useShopActions()
  const isRental = mode === 'RENTAL'
  const titleId = useId()

  /* الكمية ما بتتعدى النسخ المتوفرة من اللعبة */
  const maxQty = maxQtyOf(game.available_quantity)
  const maxNote = t(`هاد كل المتوفر (${maxQty})`, `That's all in stock (${maxQty})`)
  
  const [quantity, setQuantity] = useState(1)
  const [days,     setDays]     = useState(3)
  const [pickup,   setPickup]   = useState('')
  const [pickupError, setPickupError] = useState(false)
  const [agreeError, setAgreeError] = useState(false)
  const agreeRef = useRef<HTMLLabelElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const [address, setAddress] = useState('')
  const [addressError, setAddressError] = useState(false)
  const { user, isAdmin } = useAuth()
  const [saved, setSaved] = useState<Address[]>([])
  const addressInputRef = useRef<HTMLInputElement>(null)

  /* عناوين الحساب المحفوظة (GET /addresses): اختيار سريع بدل الكتابة من جديد */
  useEffect(() => {
    if (!user || isAdmin) return
    const ctrl = new AbortController()
    addressesApi.list(ctrl.signal).then((list: Address[]) => { if (!ctrl.signal.aborted) setSaved(list) }).catch(() => undefined)
    return () => ctrl.abort()
  }, [user, isAdmin])
  // الموافقة على السياسة: الزبون بيكبسها مرة وحدة، وبتنحفظ على الجهاز للإيجار والشراء (قرار عيشات، 10 كانون الأول)
  // إذا شالها، بتنمسح وبيرجع يُطلب منه يكبسها
  const AGREE_KEYS = ['kart-agreed', 'kart-agreed:RENTAL', 'kart-agreed:PURCHASE']
  const [agreed, setAgreedState] = useState(() => {
    try { return AGREE_KEYS.some((k) => localStorage.getItem(k) === '1') } catch { return false }
  })
  const setAgreed = (v: boolean) => {
    setAgreedState(v)
    try {
      if (v) localStorage.setItem('kart-agreed', '1')
      else AGREE_KEYS.forEach((k) => localStorage.removeItem(k))
    } catch { /* تخزين ممنوع */ }
  }
  
  const backdropRef = useRef<HTMLDivElement>(null)

  /* التركيز: ينتقل لأول حقل عند الفتح، وبيرجع للزر اللي فتح النافذة عند الإغلاق */
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const first = dialogRef.current?.querySelector<HTMLElement>('input:not([type=hidden]), button.custom-select-trigger, button:not(.acp-close)')
    first?.focus()
    return () => opener?.focus?.()
  }, [])

  /* إغلاق بـ Escape + منع scroll */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  /* حسابات الأسعار */
  const unitRent  = toNumber(game.rental_price_per_day)
  const unitBuy   = toNumber(game.purchase_price)
  const rentTotal = unitRent * quantity * days
  const buyTotal  = unitBuy  * quantity
  /* التأمين عند الباك 25% من رسوم الإيجار */
  const deposit   = Math.round(rentTotal * DEPOSIT_RATE)
  const total     = isRental ? rentTotal + deposit : buyTotal

  /* أيام الاستلام (7 أيام قادمة) — التاريخ محلي مش UTC حتى ما يتأخر يوم بعد منتصف الليل */
  const pickupDates = useMemo(
    () =>
      Array.from({ length: MAX_PICKUP_DAYS }, (_, i) => {
        const d = new Date()
        d.setDate(d.getDate() + i + 1)
        return {
          value: isoDate(d),
          label: formatDay(d, { weekday: 'short', month: 'short', day: 'numeric' }),
        }
      }),
    // t: التسميات بتتبع اللغة الحالية، فلازم يعاد الحساب لما تتغيّر
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  )

  const dayLabel = (n: number) =>
    t(
      n === 1 ? 'يوم' : n === 2 ? 'يومان' : n <= 10 ? `${n} أيام` : `${n} يوماً`,
      `${n} ${n === 1 ? 'day' : 'days'}`,
    )

  function handleAdd() {
    if (isRental && !pickup) setPickupError(true)
    if (!agreed) setAgreeError(true)
    if (address.trim().length < 3) setAddressError(true)
    if (!agreed) { agreeRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
    if ((isRental && !pickup) || address.trim().length < 3 || !agreed) return
    // التاريخ والمدة والعنوان بينتقلوا للسلة (والدفع) تلقائياً وبيقدر يعدّلهم هناك
    addToCart(game, mode, { quantity, days, address, ...(isRental ? { deliveryDate: pickup } : {}) })
    onClose()
  }

  return createPortal(
    <div
      className="acp-backdrop"
      ref={backdropRef}
      onMouseDown={(e) => { if (e.target === backdropRef.current) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="acp-dialog" ref={dialogRef}>

        {/* رأس */}
        <div className="acp-head">
          <h2 id={titleId}>
            {isRental ? t(`إيجار لعبة: ${game.name}`, `Rent: ${game.name}`) : t(`شراء لعبة: ${game.name}`, `Buy: ${game.name}`)}
          </h2>
          <button type="button" className="acp-close" onClick={onClose} aria-label={t('إغلاق', 'Close')}>
            <X size={16} />
          </button>
        </div>

        <div className="acp-body">

          {isRental ? (
            /* ══ الإيجار: كمية | تاريخ الاستلام | مدة الإيجار ══ */
            <div className="acp-rental-fields">
              <QuantityField
                label={t('الكمية من اللعبة', 'Quantity')}
                value={quantity}
                onChange={setQuantity}
                incLabel={t('زيادة', 'Increase')}
                decLabel={t('تقليل', 'Decrease')}
                max={maxQty}
                maxNote={maxNote}
              />

              <div className="acp-field">
                <label className="acp-field-label">{t('تاريخ الاستلام بالتوصيل', 'Pickup date')}</label>
                <CustomSelect
                  value={pickup}
                  onChange={(v) => { setPickup(v); setPickupError(false) }}
                  options={pickupDates.map(({ value, label }) => ({ value, label }))}
                  placeholder={t('اختر التاريخ', 'Select date')}
                  ariaLabel={t('تاريخ الاستلام بالتوصيل', 'Pickup date')}
                  className={pickupError ? 'acp-cs-error' : ''}
                />
                {pickupError && <span className="acp-field-error" role="alert">{t('اختر تاريخ الاستلام.', 'Choose a pickup date.')}</span>}
              </div>

              <div className="acp-field">
                <label className="acp-field-label">
                  {t(`مدة الإيجار (أقصاها ${MAX_RENT_DAYS} يوماً)`, `Duration (max ${MAX_RENT_DAYS} days)`)}
                </label>
                <CustomSelect
                  value={String(days)}
                  onChange={(v) => setDays(Number(v))}
                  options={DAY_OPTIONS.map((d) => ({ value: String(d), label: `${dayLabel(d)} (${formatPrice(unitRent * quantity * d)})` }))}
                  placeholder={t('اختر المدة', 'Select period')}
                  ariaLabel={t('مدة الإيجار', 'Rental duration')}
                />
              </div>

              <p className="acp-hint">
                {t(`تاريخ الاستلام أقصاه خلال ${MAX_PICKUP_DAYS} أيام قادمة`, `Pickup must be within the next ${MAX_PICKUP_DAYS} days`)}
              </p>
            </div>
          ) : (
            /* ══ الشراء: كمية | عنوان التوصيل ══ */
            <div className="acp-buy-fields">
              <QuantityField
                label={t('الكمية من اللعبة', 'Quantity')}
                value={quantity}
                onChange={setQuantity}
                incLabel={t('زيادة', 'Increase')}
                decLabel={t('تقليل', 'Decrease')}
                max={maxQty}
                maxNote={maxNote}
              />
            </div>
          )}

          {/* ══ عنوان التوصيل ══ */}
          <div className="acp-field">
            <label className="acp-field-label" htmlFor="acp-addr">{t('عنوان التوصيل', 'Delivery address')}</label>
            {saved.length > 0 && (
              <CustomSelect
                value={saved.find((a) => formatAddress(a) === address)?.id.toString() ?? ''}
                onChange={(v) => {
                  if (v === 'other') { setAddress(''); setAddressError(false); setTimeout(() => addressInputRef.current?.focus(), 0); return }
                  const a = saved.find((x) => String(x.id) === v)
                  if (a) { setAddress(formatAddress(a)); setAddressError(false) }
                }}
                options={[
                  ...saved.map((a) => ({ value: String(a.id), label: formatAddress(a) })),
                  { value: 'other', label: t('عنوان آخر', 'Another address') },
                ]}
                placeholder={t('اختر من عناوينك المحفوظة', 'Choose a saved address')}
                ariaLabel={t('عناوينك المحفوظة', 'Your saved addresses')}
              />
            )}
            <input
              ref={addressInputRef}
              id="acp-addr"
              type="text"
              className="acp-input"
              value={address}
              placeholder={t('مثال: دمشق - المزة، بناء 12', 'e.g. Damascus - Mazzeh, Building 12')}
              aria-invalid={addressError || undefined}
              maxLength={300}
              autoComplete="street-address"
              onChange={(e) => { setAddress(e.target.value); setAddressError(false) }}
            />
            {addressError && <span className="acp-field-error" role="alert">{t('اكتب عنوان التوصيل (3 أحرف على الأقل).', 'Enter the delivery address (at least 3 characters).')}</span>}
          </div>

          {/* ══ ملخص الأسعار ══ */}
          <div className="acp-summary">
            {isRental && (
              <>
                <div className="acp-sum-row">
                  <span>{t(`رسوم الإيجار (${dayLabel(days)}):`, `Rental (${dayLabel(days)}):`)}</span>
                  <b>{formatPrice(rentTotal)}</b>
                </div>
                <div className="acp-sum-row acp-sum-row--muted">
                  <span>{t('تأمين مسترد عند الإرجاع:', 'Refundable deposit:')}</span>
                  <b>{formatPrice(deposit)}</b>
                </div>
              </>
            )}
            <div className="acp-sum-row acp-sum-total">
              <span>{isRental ? t('الإجمالي المستحق للإيجار:', 'Rental total:') : t('الإجمالي المستحق للشراء :', 'Purchase total:')}</span>
              <b>{formatPrice(total)}</b>
            </div>
          </div>

          {/* ══ السياسة ══ */}
          <div className="acp-policy">
            <div className="acp-policy-head">
              <ShieldCheck size={14} weight="duotone" />
              <b>{isRental ? t('سياسة التأجير باختصار:', 'Rental policy:') : t('سياسة الشراء والتوصيل:', 'Purchase policy:')}</b>
            </div>

            <p>
              {isRental ? (
                <>
                  {t('مدة الإيجار القصوى هي ', 'Max rental is ')}
                  <b>{t(`${MAX_RENT_DAYS} يوماً`, `${MAX_RENT_DAYS} days`)}</b>
                  {t('، ويجب تحديد تاريخ الاستلام خلال ', '. Pickup within ')}
                  <b>{t(`${MAX_PICKUP_DAYS} أيام`, `${MAX_PICKUP_DAYS} days`)}</b>
                  {t(
                    ' كحد أقصى. يُسترد مبلغ التأمين كاملاً عند إعادة اللعبة بجميع بطاقاتها وقطعها سليمة وفي الموعد المحدد؛ وفي حال التأخير أو فقدان القطع يُقتطع جزء من التأمين وفق لائحة الصيانة.',
                    '. Full deposit refund on time & complete return. Late or missing pieces result in partial deduction.',
                  )}
                </>
              ) : (
                t(
                  'اللعبة جديدة ومغلّفة بالكامل وتُسلَّم عبر مندوب التوصيل خلال 24-48 ساعة مع ضمان استبدال فوري في حال وجود أي نقص مصنعي بالقطع.',
                  'Brand new sealed game, delivered in 24-48h with immediate replacement for manufacturing defects.',
                )
              )}
            </p>

            <label className="acp-agree" ref={agreeRef}>
              <input type="checkbox" checked={agreed} aria-invalid={agreeError && !agreed ? true : undefined} onChange={(e) => { setAgreed(e.target.checked); setAgreeError(false) }} />
              <span>
                {isRental
                  ? <>{t('أوافق على ', 'I agree to the ')}<Link to="/rental-policy" target="_blank" rel="noopener noreferrer" onClick={onClose}>{t('سياسة التأجير الموضحة أعلاه', 'rental policy above')}</Link></>
                  : t('أوافق على سياسة الشراء والتوصيل الموضحة أعلاه', 'I agree to the purchase & delivery policy above')}
              </span>
            </label>
          </div>

        </div>

        {/* فوتر */}
        <div className="acp-footer">
          {agreeError && !agreed && <span className="acp-field-error" role="alert">{t('وافق على السياسة لتكمل.', 'Please agree to the policy to continue.')}</span>}
          <button type="button" className="acp-submit" onClick={handleAdd}>
            <ShoppingCartSimple size={18} weight="bold" />
            {isRental ? t('أضف طلب الإيجار للسلة', 'Add rental to cart') : t('أضف طلب الشراء للسلة', 'Add purchase to cart')}
          </button>
        </div>

      </div>
    </div>,
    document.body,
  )
}