// ══════════════════════════════════════════════════════════════════════
// طبقة المساعدة - Error handling ورسائل الأخطاء
// Mock API لا يحتاج HTTP، لكن نحتفظ بـ error handling
// ══════════════════════════════════════════════════════════════════════
import { tr } from './i18n'

export interface FieldError {
  field: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly details: FieldError[]
  /** رسالة السيرفر الأصلية قبل الترجمة (مثلاً لنطلع رقم اللعبة منها) */
  readonly raw?: string

  constructor(status: number, message: string, code?: string, details: FieldError[] = [], raw?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.raw = raw
  }
}

// رسائل حسب كود الخطأ (أدق من ترجمة النص)
const CODE_MESSAGES = (): Record<string, string> => ({
  APPLICATION_ALREADY_PENDING: tr('عندك طلب مقهى قيد المراجعة. انتظر ردّ الإدارة قبل ما تقدّم طلب جديد.', 'You already have a café application under review. Wait for the team’s reply before sending another.'),
  CAFE_ALREADY_REGISTERED: tr('مقهاك مسجّل عنا من قبل.', 'Your café is already registered.'),
  CAFE_NOT_REGISTERED: tr('لازم تسجّل مقهاك وتنوافق عليه الإدارة أولاً قبل اختيار الباقة.', 'Register your café and get it approved first, then choose a plan.'),
  CAFE_INACTIVE: tr('مقهاك مو مفعّل حالياً. تواصل مع الإدارة.', 'Your café isn’t active right now. Please contact the team.'),
  ORDER_NOT_CANCELLABLE: tr('ما عاد فيك تلغي هالطلب: انأكّد أو طلع من المحل.', 'This order can’t be cancelled any more: it was confirmed or has left the shop.'),
  ORDER_ALREADY_CANCELLED: tr('هالطلب ملغي من قبل.', 'This order is already cancelled.'),
  SUBSCRIPTION_ORDER_NOT_CANCELLABLE: tr('طلبات الاشتراك بتنلغى مع الاشتراك نفسه، من صفحة اشتراكاتي.', 'Subscription orders are cancelled with the subscription, from My subscriptions.'),
})

// ترجمة رسائل الباك إند (إنكليزي) لرسائل مفهومة للمستخدم.
// tr() بيُستدعى وقت بناء الخطأ، فالرسالة بتطلع بلغة الواجهة الحالية.
const MESSAGE_MAP = (): [RegExp, string][] => [
  [/^Invalid email or password$/i, tr('الإيميل أو كلمة السر غلط.', 'Wrong email or password.')],
  [/^Email verification required$/i, tr('لازم تأكّد إيميلك قبل تسجيل الدخول.', 'Please verify your email before logging in.')],
  [/^Account is not active$/i, tr('الحساب غير مفعّل حالياً.', "This account isn't active right now.")],
  [/^Email is already registered$/i, tr('هالإيميل مسجّل من قبل.', 'This email is already registered.')],
  [/^Invalid or expired verification code$/i, tr('كود التأكيد غلط أو انتهت صلاحيته.', 'The verification code is wrong or has expired.')],
  [/^Customer role is not configured$/i, tr('إعدادات الأدوار ناقصة بالسيرفر (شغّل roles seeder).', "Roles aren't set up on the server (run the roles seeder).")],
  // الباك إند صار يزيد « during the requested period» (حجوزات بنفس التواريخ)
  [/^Insufficient stock for game \d+( during the requested period)?$/i, tr('الكمية المطلوبة من إحدى الألعاب مو متوفرة بالتواريخ اللي اخترتها.', "One of the games isn't available in that quantity for the dates you picked.")],
  [/^Game \d+ is inactive$/i, tr('إحدى الألعاب بالطلب غير متاحة حالياً.', "One of the games in your order isn't available right now.")],
  [/^Game not found$/i, tr('اللعبة غير موجودة.', 'Game not found.')],
  [/^Complete a rental of game \d+ before purchasing it$/i, tr('لازم تستأجر اللعبة وترجّعها قبل ما تقدر تشتريها.', 'You need to rent and return this game before you can buy it.')],
  [/^Complete a rental or purchase of this game before reviewing it$/i, tr('لازم تكمّل طلب إيجار أو شراء لهذه اللعبة قبل ما تكتب تعليقاً.', 'You need to complete a rental or purchase of this game before you can review it.')],
  [/^Coupon not found$/i, tr('الكوبون غير موجود.', 'Coupon not found.')],
  [/^Coupon already used$/i, tr('الكوبون مستخدم من قبل.', 'This coupon has already been used.')],
  [/^Coupon is not valid for this order$/i, tr('الكوبون غير صالح لهالطلب.', "This coupon isn't valid for this order.")],
  [/^Minimum coupon order amount not met$/i, tr('قيمة الطلب أقل من الحد الأدنى للكوبون.', "Your order is below the coupon's minimum amount.")],
  [/^Coupon usage limit reached$/i, tr('الكوبون وصل لحد الاستخدام.', 'This coupon has reached its usage limit.')],
  [/^Coupons are allowed only for rentals$/i, tr('الكوبونات للإيجار فقط.', 'Coupons only apply to rentals.')],
  [/^Provide 1 to 7 items$/i, tr('الطلب الواحد لازم يحتوي من 1 لـ 7 ألعاب.', 'An order must contain 1 to 7 games.')],
  [/^Customer access required$/i, tr('هالميزة متاحة لحسابات الزبائن فقط.', 'This feature is only available to customer accounts.')],
  [/^Admin access required$/i, tr('هالصفحة للمسؤولين فقط.', 'This page is for admins only.')],
  [/^Order not found$/i, tr('الطلب غير موجود.', 'Order not found.')],
  [/^Address not found$/i, tr('العنوان غير موجود.', 'Address not found.')],
  [/^Cannot reverse a delivered or completed item$/i, tr('ما فيك ترجّع حالة عنصر تم تسليمه أو إكماله.', "You can't roll back an item that's been delivered or completed.")],
  [/^Rental must be returned before completion$/i, tr('لازم تتسجّل إعادة اللعبة قبل إكمال الإيجار.', "The game's return must be logged before completing the rental.")],
  [/^A complete return inspection is required$/i, tr('لازم فحص إرجاع كامل قبل إكمال الإيجار.', 'A full return inspection is required before completing the rental.')],
  [/^Only delivered rentals can be returned and inspected$/i, tr('فحص الإرجاع بس لإيجار تم تسليمه.', 'Only delivered rentals can be inspected on return.')],
  [/^Good and damaged quantities must equal the rented quantity$/i, tr('مجموع النسخ السليمة والمتضررة لازم يساوي الكمية المستأجرة.', 'Good plus damaged copies must equal the rented quantity.')],
  [/^Return condition must match the damaged quantity$/i, tr('حالة اللعبة ما بتتطابق مع عدد النسخ المتضررة.', "The condition doesn't match the number of damaged copies.")],
  [/^Notes are required for damaged, missing-parts or unusable games$/i, tr('الملاحظات مطلوبة إذا اللعبة متضررة أو ناقصة أو ما بتنفع.', 'Notes are required for damaged, incomplete or unusable games.')],
  [/^Inventory no longer covers reservations$/i, tr('المخزون ما عاد يكفي الحجوزات.', 'Inventory no longer covers the reservations.')],
  // حجوزات ألعاب المقاهي
  [/^Booking start time must be in the future$/i, tr('وقت الحجز لازم يكون لقدّام، مو بالماضي.', 'The booking time must be in the future.')],
  [/^The complete booking period must fit within cafe opening hours$/i, tr('وقت الحجز لازم يكون كلّه ضمن دوام المقهى.', "The whole booking must fit within the café's opening hours.")],
  [/^(This start time is not configured for the cafe|This booking time is no longer available|This game has already been booked for an overlapping period)$/i, tr('هالوقت مو متاح للحجز، اختار وقت تاني.', "That time isn't available. Pick another one.")],
  [/^(Active )?game was not found in this cafe$/i, tr('هاللعبة مو موجودة بهالمقهى هلق.', "This game isn't at this café right now.")],
  [/^Active cafe not found$/i, tr('المقهى مو متاح هلق.', "This café isn't available right now.")],
  [/^date must be a real calendar date/i, tr('التاريخ مو صحيح.', "That date isn't valid.")],
  [/^Reservation not found$/i, tr('الحجز مو موجود.', 'Booking not found.')],
  [/^Reservation is already cancelled$/i, tr('الحجز ملغى من قبل.', 'This booking is already cancelled.')],
  [/^Completed reservations cannot be cancelled$/i, tr('ما فيك تلغي حجز مكتمل.', "A completed booking can't be cancelled.")],
  [/^Reservations can only be cancelled at least 2 hours before their start time$/i, tr('فيك تلغي الحجز بس قبل موعده بساعتين عالأقل.', 'You can cancel a booking only up to 2 hours before it starts.')],
  [/^Reservations cannot be cancelled after their scheduled end time$/i, tr('وقت الحجز خلص، ما فيك تلغيه.', "This booking has already ended, so it can't be cancelled.")],
  [/^CSRF validation failed$/i, tr('تم رفض الطلب لأسباب أمنية (CSRF).', 'Request rejected for security reasons (CSRF).')],
  [/^ThrottlerException/i, tr('طلبات كتير ورا بعض، استنى دقيقة وجرّب.', 'Too many requests. Wait a minute and try again.')],
]

const STATUS_FALLBACK = (): Record<number, string> => ({
  0: tr('تعذّر الاتصال بالسيرفر. تأكد إنو الباك إند شغّال.', "Couldn't reach the server. Make sure the backend is running."),
  400: tr('البيانات المدخلة غير صحيحة.', 'Some of the details you entered are invalid.'),
  401: tr('لازم تسجّل دخول أولاً.', 'Please log in first.'),
  403: tr('ما عندك صلاحية لهالعملية.', "You don't have permission to do that."),
  404: tr('العنصر المطلوب غير موجود.', "The requested item wasn't found."),
  409: tr('تعارض مع بيانات موجودة.', 'This conflicts with existing data.'),
  429: tr('طلبات كتير ورا بعض، استنى دقيقة وجرّب.', 'Too many requests. Wait a minute and try again.'),
})

export function translateMessage(message: string): string {
  for (const [pattern, text] of MESSAGE_MAP()) if (pattern.test(message.trim())) return text
  return message
}

// ══════════════════════════════════════════════════════════════════════
// Helper functions - محتفظين فيها لأنها تستخدم في أماكن أخرى
// ══════════════════════════════════════════════════════════════════════

export function qs(params: object): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const s = search.toString()
  return s ? `?${s}` : ''
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return tr('صار خطأ غير متوقع.', 'Something unexpected went wrong.')
}

// ══════════════════════════════════════════════════════════════════════
// HTTP Client - للاتصال بالـ Backend
// ══════════════════════════════════════════════════════════════════════

const BASE_URL = '/api/v1'

/** افتراضي النوع المرن للاستدعاءات القديمة؛ الجديدة بتمرّر النوع: api.get<Order[]>('/orders') */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any

async function request<T = Loose>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${path}`
  
  const response = await fetch(url, {
    ...options,
    credentials: 'include', // Session cookies
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Protection': '1', // Required by backend for POST/PATCH/DELETE
      ...options.headers,
    },
  })

  // Handle non-JSON responses (like 204 No Content)
  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (!response.ok) {
    const message = (data?.code && CODE_MESSAGES()[data.code]) || translateMessage(data?.message || STATUS_FALLBACK()[response.status] || STATUS_FALLBACK()[0])
    throw new ApiError(
      response.status,
      message,
      data?.code,
      data?.details || [],
      data?.message,
    )
  }

  // Backend wraps responses in {success, statusCode, message, data}
  // - Arrays become {data: {items: [...]}}
  // - Paginated lists become {data: {items: [], total: X, page: Y, limit: Z}}
  // - Objects become {data: {...}}
  // - null/empty becomes {data: null}
  if (data && typeof data === 'object' && 'data' in data) {
    const payload = data.data
    
    // Check if it's an array wrapper (only has items + optional pagination metadata)
    if (payload && typeof payload === 'object' && 'items' in payload && Array.isArray(payload.items)) {
      const keys = Object.keys(payload)
      const isArrayWrapper = keys.length === 1 || // Only 'items'
        keys.every(k => ['items', 'total', 'page', 'limit', 'next_cursor', 'has_more'].includes(k))
      
      if (isArrayWrapper) {
        // If it has pagination metadata, keep the whole object
        if ('total' in payload || 'page' in payload || 'has_more' in payload) {
          return payload
        }
        // Otherwise just return the items array
        return payload.items
      }
    }
    
    // If data is null, return null
    if (payload === null) {
      return null as T
    }
    
    // Otherwise return the data object as-is (e.g., Order with items property)
    return payload
  }

  return data
}

export const api = {
  async get<T = Loose>(path: string, options?: RequestInit) {
    return request<T>(path, { ...options, method: 'GET' })
  },

  async post<T = Loose>(path: string, body?: unknown, options?: RequestInit) {
    return request<T>(path, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  },

  async patch<T = Loose>(path: string, body?: unknown, options?: RequestInit) {
    return request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    })
  },

  async put<T = Loose>(path: string, body?: unknown, options?: RequestInit) {
    return request<T>(path, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  },

  async del<T = Loose>(path: string, options?: RequestInit) {
    return request<T>(path, { ...options, method: 'DELETE' })
  },

  // For multipart/form-data (file uploads)
  async postForm(path: string, formData: FormData, options?: RequestInit) {
    const url = `${BASE_URL}${path}`
    const response = await fetch(url, {
      ...options,
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-CSRF-Protection': '1', // Required by backend
        ...options?.headers,
      },
      body: formData,
    })

    const text = await response.text()
    const data = text ? JSON.parse(text) : null

    if (!response.ok) {
      const message = (data?.code && CODE_MESSAGES()[data.code]) || translateMessage(data?.message || STATUS_FALLBACK()[response.status] || STATUS_FALLBACK()[0])
      throw new ApiError(response.status, message, data?.code, data?.details || [], data?.message)
    }

    // Unwrap backend response structure (same as request function)
    if (data && typeof data === 'object' && 'data' in data) {
      const payload = data.data
      
      // Check if it's an array wrapper (only has items + optional pagination metadata)
      if (payload && typeof payload === 'object' && 'items' in payload && Array.isArray(payload.items)) {
        const keys = Object.keys(payload)
        const isArrayWrapper = keys.length === 1 || 
          keys.every(k => ['items', 'total', 'page', 'limit', 'next_cursor', 'has_more'].includes(k))
        
        if (isArrayWrapper) {
          // If it has pagination metadata, keep the whole object
          if ('total' in payload || 'page' in payload || 'has_more' in payload) {
            return payload
          }
          return payload.items
        }
      }
      
      if (payload === null) {
        return null
      }
      
      return payload
    }

    return data
  },
}
