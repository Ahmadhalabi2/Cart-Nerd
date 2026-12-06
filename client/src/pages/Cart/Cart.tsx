import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, Tote, Trash } from '@phosphor-icons/react'
import { EmptyState, PageShell } from '../../components/ui/ui'
import { type CartItem } from '../../context/CartContext'
import { useCartStockCheck, useShopActions } from '../../lib/useShopActions'
import { bookingsLabel, formatPrice, itemsLabel, toNumber } from '../../lib/format'
import { buildGroups, isoDate } from '../Checkout/checkoutMath'
import { estimateRental, useOrderQuotes } from '../../lib/orderQuote'
import type { OrderType } from '../../lib/types'
import DatePicker from '../../components/ui/DatePicker'
import { useToast } from '../../context/ToastContext'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import './Cart.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useAuth } from '../../context/AuthContext'

// rentPrice = سعر اليوم، والإيجار الأسبوعي = rentPrice × 7
const lineTotal = (i: CartItem) =>
  i.mode === 'RENTAL'
    ? toNumber(i.rentPrice) * i.quantity * (i.days || 7)
    : toNumber(i.buyPrice) * i.quantity

/* نفس خيارات نافذة «أضف للسلة»: 1..30 يوم (حد الباك) */
const RENT_OPTIONS = [1, 2, 3, 5, 7, 10, 14, 21, 28, 30].map((d) => ({
  days: d,
  ar: d === 1 ? 'يوم' : d === 2 ? 'يومان' : d <= 10 ? `${d} أيام` : `${d} يوماً`,
  en: `${d} ${d === 1 ? 'day' : 'days'}`,
}))
const MAX_ADVANCE = 7
const isoLocal = isoDate
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoLocal(d) }

export default function Cart() {
  const { t } = usePreferences()
  usePageMeta(t('السلة', 'Cart'), undefined, { noindex: true })
  const { items, update, removeFromCart } = useShopActions()
  useCartStockCheck()
  const navigate = useNavigate()
  const { notify } = useToast()
  const { user, isAdmin } = useAuth()

  const groups = useMemo(
    () =>
      (['PURCHASE', 'RENTAL'] as OrderType[])
        .map((mode) => ({ mode, items: items.filter((i) => i.mode === mode) }))
        .filter((g) => g.items.length > 0),
    [items],
  )

  /* مبالغ الإيجار من الباك (رسوم + تأمين 25%)، وتقدير محلي بنفس المعادلات لحد ما يوصل الرد */
  const invoices = useMemo(() => buildGroups(items), [items])
  const { quotes, exact } = useOrderQuotes(invoices, undefined, !!user && !isAdmin)

  if (items.length === 0) {
    return (
      <PageShell eyebrow={t('السلة', 'Cart')} title={t('سلّتك', 'Your cart')}>
        <EmptyState
          icon={<Tote size={30} />}
          title={t('سلّتك فاضية', 'Your cart is empty')}
          text={t('تصفّح الألعاب واختار اللي بدك تستأجره أو تشتريه.', 'Browse the games and pick what you want to rent or buy.')}
          action={<Link className="ui-btn" to="/games">{t('تصفّح الألعاب', 'Browse games')}</Link>}
        />
      </PageShell>
    )
  }

  const totalOf = (mode: OrderType) =>
    items.filter((i) => i.mode === mode).reduce((s, i) => s + lineTotal(i), 0)
  const purchaseTotal = totalOf('PURCHASE')
  const rentalTotal = totalOf('RENTAL')
  const rentalQuotes = invoices.map((g, idx) => (g.mode === 'RENTAL' ? quotes[idx] ?? estimateRental(g.items) : null))
  const depositTotal = rentalQuotes.reduce((s, q) => s + (q?.security_deposit_total ?? 0), 0)
  const grandTotal = purchaseTotal + rentalQuotes.reduce((s, q) => s + (q?.total_amount ?? 0), 0)

  /* المتابعة للدفع: إذا ناقص عنوان أو تاريخ، منسكرول للحقل الناقص ومنركّز عليه حتى يعرف الزبون شو يعبّي */
  const goCheckout = () => {
    const bad = items.find((i) => (i.address || '').trim().length < 3 || (i.mode === 'RENTAL' && !i.deliveryDate))
    if (bad) {
      const missingAddress = (bad.address || '').trim().length < 3
      notify(
        missingAddress
          ? t(`اكتب عنوان التوصيل لـ «${bad.name}».`, `Enter the delivery address for "${bad.name}".`)
          : t(`اختر تاريخ التوصيل لـ «${bad.name}».`, `Choose a delivery date for "${bad.name}".`),
        'error',
      )
      const el = document.getElementById(missingAddress ? `cart-addr-${bad.key}` : `cart-date-${bad.key}`)
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      window.setTimeout(() => el?.focus({ preventScroll: true }), 350)
      return
    }
    navigate('/checkout')
  }

  return (
    <main className="cart-page-wrapper">
      <header className="cart-page-head">
        <div className="cart-page-head-text">
          <h1>{t('سلتك', 'Your cart')}</h1>
          <p>{t('مفصولة لفاتورتين واضحتين لسهولة المراجعة والتوصيل.', 'Split into two clear invoices for easy review and delivery.')}</p>
        </div>
        <Link to="/games" className="cart-add-more">
          + {t('إضافة ألعاب أخرى', 'Add more games')}
        </Link>
      </header>

      <div className="cart-page-container">
        {/* الفواتير (يمين) */}
        <div className="cart-items-wrapper">
          {groups.map(({ mode, items: group }) => {
            const total = group.reduce((s, i) => s + lineTotal(i), 0)
            const isRental = mode === 'RENTAL'
            return (
              <section key={mode} className="cart-invoice-wrapper">
                <div className="cart-invoice-header">
                  <div className={`cart-invoice-icon-badge ${isRental ? 'is-rental' : 'is-purchase'}`}>
                    {isRental ? '🎲' : '🛍️'}
                  </div>
                  <div className="cart-invoice-header-text">
                    <h2>
                      {isRental ? t('فاتورة الإيجار', 'Rental Invoice') : t('فاتورة الشراء', 'Purchase Invoice')}{' '}
                      <span dir="ltr">({isRental ? 'Rental Invoice' : 'Purchase Invoice'})</span>
                    </h2>
                    <p>
                      {isRental
                        ? t('استئجار أسبوعي مرن مع إمكانية تعديل التاريخ والمدة مباشرة', 'Flexible weekly rental — edit date and duration right here')
                        : t('ألعاب جديدة بتتملكها وتضل بمكتبتك الخاصة', 'New games you own and keep in your library')}
                    </p>
                  </div>
                  <span className="cart-invoice-count">
                    {isRental ? bookingsLabel(group.length) : itemsLabel(group.length)}
                  </span>
                </div>

                <div className="cart-invoice-items">
                  {group.map((item) => (
                    <div key={item.key} className={`cart-mini-item ${isRental ? 'is-rental' : 'is-purchase'}`}>
                      <div className="cart-mini-item-top">
                        <div className={`cart-mini-item-icon${item.image ? ' has-img' : ''}`}>
                          {item.image ? <img width={80} height={80} src={item.image} alt="" loading="lazy" /> : '🏝️'}
                        </div>
                        <div className="cart-mini-item-info">
                          <h3>{item.name}</h3>
                          <p>
                            {isRental ? t('الإيجار الأسبوعي:', 'Weekly rent:') : t('سعر القطعة:', 'Unit price:')}{' '}
                            {formatPrice(isRental ? toNumber(item.rentPrice) * 7 : item.buyPrice)}
                          </p>
                        </div>
                        <div className="cart-mini-item-actions">
                          <span className="cart-mini-item-price">{formatPrice(lineTotal(item))}</span>
                          <button
                            type="button"
                            className="cart-mini-delete"
                            aria-label={t('حذف', 'Remove')}
                            onClick={() => void removeFromCart(item)}
                          >
                            <Trash size={16} weight="regular" />
                          </button>
                          <div className="cart-mini-qty" role="group" aria-label={t('الكمية', 'Quantity')}>
                            <button
                              type="button"
                              onClick={() => update(item.key, { quantity: item.quantity - 1 })}
                              disabled={item.quantity <= 1}
                              aria-label={t('إنقاص الكمية', 'Decrease quantity')}
                            >
                              <Minus size={14} weight="bold" />
                            </button>
                            <b aria-live="polite">{item.quantity}</b>
                            <button
                              type="button"
                              onClick={() => update(item.key, { quantity: item.quantity + 1 })}
                              disabled={item.quantity >= (item.maxQty ?? 99)}
                              aria-label={t('زيادة الكمية', 'Increase quantity')}
                              title={item.quantity >= (item.maxQty ?? 99) ? t('هاد كل المتوفر', "That's all in stock") : undefined}
                            >
                              <Plus size={14} weight="bold" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {isRental && (
                        <div className="cart-mini-item-bottom">
                          <div className="cart-mini-field">
                            <span className="cart-mini-label">📅 {t('تاريخ التوصيل:', 'Delivery date:')}</span>
                            <DatePicker
                              id={`cart-date-${item.key}`}
                              value={item.deliveryDate || ''}
                              onChange={(date) => update(item.key, { deliveryDate: date })}
                              min={plusDays(0)}
                              max={plusDays(MAX_ADVANCE)}
                              placeholder={t('اختر تاريخ التوصيل', 'Select delivery date')}
                            />
                            {!item.deliveryDate && (
                              <span className="cart-field-error" role="alert">{t('اختر تاريخ التوصيل (خلال 7 أيام).', 'Choose a delivery date (within 7 days).')}</span>
                            )}

                          </div>
                          <div className="cart-mini-field">
                            <span className="cart-mini-label">⌛ {t('مدة الاستئجار:', 'Rental period:')}</span>
                            <CustomSelect
                              value={String(item.days || 7)}
                              onChange={(val) => update(item.key, { days: Number(val) })}
                              options={RENT_OPTIONS.map((o) => ({
                                value: String(o.days),
                                label: t(o.ar, o.en),
                              }))}
                              placeholder={t('اختر المدة', 'Select period')}
                              size="sm"
                            />
                          </div>
                        </div>
                      )}

                      <div className="cart-mini-item-address">
                        <span className="cart-mini-label">📍 {t('عنوان التوصيل:', 'Delivery address:')}</span>
                        <input
                          id={`cart-addr-${item.key}`}
                          type="text"
                          className="cart-address-input"
                          value={item.address || ''}
                          maxLength={300}
                          autoComplete="street-address"
                          placeholder={t('مثال: دمشق - المزة، بناء 12', 'e.g. Damascus - Mazzeh, Building 12')}
                          aria-invalid={(item.address || '').trim().length < 3 || undefined}
                          onChange={(e) => update(item.key, { address: e.target.value })}
                        />
                        {(item.address || '').trim().length < 3 && (
                          <span className="cart-field-error" role="alert">{t('اكتب عنوان التوصيل لهاللعبة.', 'Enter the delivery address for this game.')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-invoice-footer">
                  <Link to={isRental ? '/rental-policy' : '/purchase-policy'} className="cart-invoice-footnote">
                    {isRental ? '📜' : '📦'}{' '}
                    {isRental ? t('مراجعة سياسة الاستئجار', 'Review rental policy') : t('مراجعة سياسة الشراء', 'Review purchase policy')}
                  </Link>
                  <div className="cart-invoice-total-line">
                    <span>{isRental ? t('مجموع فاتورة الإيجار:', 'Rental total:') : t('مجموع فاتورة الشراء:', 'Purchase total:')}</span>
                    <strong className="cart-invoice-total-price">{formatPrice(total)}</strong>
                  </div>
                </div>
              </section>
            )
          })}
        </div>

        {/* الملخص (يسار) */}
        <aside className="cart-summary-card">
          <h2 className="cart-summary-title">{t('ملخص السلة الموحد', 'Unified cart summary')}</h2>

          <dl className="cart-summary-section">
            <div>
              <dt>{t('مجموع فاتورة الشراء:', 'Purchase total:')}</dt>
              <dd>{formatPrice(purchaseTotal)}</dd>
            </div>
            <div>
              <dt>{t('مجموع فاتورة الإيجار:', 'Rental total:')}</dt>
              <dd>{formatPrice(rentalTotal)}</dd>
            </div>
            <div>
              <dt>{t('تأمين مسترد (25% من الإيجار):', 'Refundable deposit (25% of rental):')}</dt>
              <dd>{formatPrice(depositTotal)}</dd>
            </div>
          </dl>

          <div className="cart-summary-total">
            <span>{exact ? t('الإجمالي:', 'Total:') : t('الإجمالي التقديري:', 'Estimated total:')}</span>
            <strong className="cart-summary-total-amount">{formatPrice(grandTotal)}</strong>
          </div>

          <p className="cart-summary-note">
            💡{' '}
            {t(
              'عند المتابعة لإتمام الدفع، فيك تختار كوبون من كوبوناتك لفاتورة الإيجار، ورح يصدرلك النظام فاتورة منفصلة للإيجار وللشراء تلقائياً!',
              'At checkout you can pick one of your coupons for the rental invoice, and the system will automatically issue separate rental and purchase invoices!',
            )}
          </p>

          {isAdmin ? (
            <p className="ui-note">
              {t('حسابات الإدارة ما بتقدر تبعت طلبات. جرّب بحساب زبون.', "Admin accounts can't place orders.")}
            </p>
          ) : (
            <>
              <button type="button" className="cart-btn-checkout cart-btn-checkout--card" onClick={goCheckout}>
                ← {t('المتابعة لإتمام الدفع', 'Continue to checkout')}
              </button>
              <button type="button" className="cart-btn-continue" onClick={() => navigate('/games')}>
                {t('متابعة التسوق', 'Continue shopping')}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* شريط ثابت تحت (جوال/تابلت): الإجمالي وزر المتابعة دايماً ظاهرين */}
      {!isAdmin && (
        <div className="cart-sticky-bar">
          <div className="cart-sticky-total">
            <span>{t('الإجمالي التقديري', 'Estimated total')}</span>
            <strong>{formatPrice(grandTotal)}</strong>
          </div>
          <button type="button" className="cart-btn-checkout cart-btn-checkout--bar" onClick={goCheckout}>
            ← {t('المتابعة لإتمام الدفع', 'Continue to checkout')}
          </button>
        </div>
      )}
    </main>
  )
}