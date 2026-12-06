import type { GameLevel, GameListItem, OrderItemStatus, OrderStatus, OrderType } from './types'
import { locale, tr } from './i18n'

export const FALLBACK_GAME_IMAGE = null

/**
 * خريطة ترجمة بخصائص getter: كل قراءة (LABEL[key]) بتستدعي tr() وقت القراءة،
 * فبتتبع اللغة الحالية، وبتضل متوافقة مع Object.keys و LABEL.KEY.
 */
function i18nLabels<K extends string>(pairs: Record<K, [ar: string, en: string]>): Readonly<Record<K, string>> {
  const out = {} as Record<K, string>
  for (const key of Object.keys(pairs) as K[]) {
    const [ar, en] = pairs[key]
    Object.defineProperty(out, key, { enumerable: true, get: () => tr(ar, en) })
  }
  return out
}

export const LEVEL_LABEL = i18nLabels<GameLevel>({
  EASY: ['سهل', 'Easy'],
  MEDIUM: ['متوسط', 'Medium'],
  HARD: ['صعب', 'Hard'],
})

export const ORDER_TYPE_LABEL = i18nLabels<OrderType>({
  RENTAL: ['إيجار', 'Rental'],
  PURCHASE: ['شراء', 'Purchase'],
})

export const ORDER_STATUS_LABEL = i18nLabels<OrderStatus>({
  PENDING: ['قيد المراجعة', 'Under review'],
  CONFIRMED: ['مؤكد', 'Confirmed'],
  PROCESSING: ['قيد التجهيز', 'Being prepared'],
  DELIVERING: ['بالطريق إليك', 'On its way'],
  DELIVERED: ['تم التسليم', 'Delivered'],
  COMPLETED: ['مكتمل', 'Completed'],
  CANCELLED: ['ملغي', 'Cancelled'],
})

export const ITEM_STATUS_LABEL = i18nLabels<OrderItemStatus>({
  PENDING: ['قيد المراجعة', 'Under review'],
  CONFIRMED: ['مؤكد', 'Confirmed'],
  PREPARING: ['قيد التجهيز', 'Being prepared'],
  DELIVERING: ['بالطريق', 'On the way'],
  DELIVERED: ['تم التسليم', 'Delivered'],
  RETURNED: ['تم الإرجاع', 'Returned'],
  COMPLETED: ['مكتمل', 'Completed'],
  CANCELLED: ['ملغي', 'Cancelled'],
})

/** لون نقطة كل حالة بالقوائم المنسدلة (نفس تسلسل رحلة الطلب) */
export const STATUS_TONE: Record<OrderStatus | OrderItemStatus, 'gold' | 'info' | 'blue' | 'orange' | 'success' | 'danger'> = {
  PENDING: 'gold',
  CONFIRMED: 'info',
  PROCESSING: 'blue',
  PREPARING: 'blue',
  DELIVERING: 'orange',
  DELIVERED: 'success',
  RETURNED: 'info',
  COMPLETED: 'success',
  CANCELLED: 'danger',
}

export const ITEM_STATUS_FLOW: OrderItemStatus[] = [
  'PENDING', 'CONFIRMED', 'PREPARING', 'DELIVERING', 'DELIVERED', 'COMPLETED',
]

export function toNumber(value: string | number): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export function formatPrice(value: string | number): string {
  return `${toNumber(value).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${tr('ل.س', 'SYP')}`
}

/** قيمة خصم الكوبون: «10%» أو «5,000 ل.س» */
export const couponDiscount = (c: { discount_type: string; discount_value: string | number }) =>
  c.discount_type === 'PERCENTAGE' ? `${toNumber(c.discount_value)}%` : formatPrice(c.discount_value)

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(`${locale()}-u-nu-latn`, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

/** تاريخ للعرض بصيغة موحّدة (أرقام لاتينية + أسماء الأشهر حسب اللغة)، مع خيارات اختيارية (يوم الأسبوع…) */
export function formatDay(d: Date, options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }): string {
  return d.toLocaleDateString(`${locale()}-u-nu-latn`, options)
}

export const playersLabel = (min: number, max: number) =>
  min === max
    ? tr(`${min} لاعبين`, `${min} ${min === 1 ? 'player' : 'players'}`)
    : tr(`${min}-${max} لاعبين`, `${min}-${max} players`)

/** جمع عربي صحيح: 1 مفرد، 2 مثنى، 3-10 جمع، 11+ مفرد. (en: مفرد/جمع) */
export function countLabel(n: number, forms: { one: string; two: string; few: string; many: string; enOne: string; enMany: string }) {
  const ar = n === 1 ? forms.one : n === 2 ? forms.two : n >= 3 && n <= 10 ? forms.few : forms.many
  return tr(n === 2 ? ar : `${n} ${ar}`, `${n} ${n === 1 ? forms.enOne : forms.enMany}`)
}

export const bookingsLabel = (n: number) =>
  countLabel(n, { one: 'حجز', two: 'حجزان', few: 'حجوزات', many: 'حجز', enOne: 'booking', enMany: 'bookings' })
export const itemsLabel = (n: number) =>
  countLabel(n, { one: 'صنف', two: 'صنفان', few: 'أصناف', many: 'صنف', enOne: 'item', enMany: 'items' })

export const durationLabel = (minutes: number) => tr(`${minutes} دقيقة`, `${minutes} min`)

/** توحيد النص العربي للبحث: بدون تشكيل، وأ/إ/آ → ا، ة → ه، ى → ي */
export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()
}

export function availability(game: Pick<GameListItem, 'status' | 'available_quantity'>) {
  if (game.status !== 'ACTIVE') return { available: false, label: tr('غير متاحة', 'Unavailable') }
  if (game.available_quantity <= 0) return { available: false, label: tr('مؤجّرة حالياً', 'Currently rented') }
  return { available: true, label: tr('متاحة', 'Available') }
}

/** يرجع الـ URL لو موجود، وإلا undefined — المكوّن يعرض placeholder */
export const gameImage = (url: string | null | undefined): string | undefined => url ?? undefined
