import { shrinkImages } from './imageResize'
import type { components } from './api-types'

/** أنواع الـAPI المولّدة من Swagger (npm run gen:api-types) */
type ApiSchemas = components['schemas']

// ══════════════════════════════════════════════════════════════════════
// Backend API - Frontend متصل بالـ Backend الحقيقي
// ══════════════════════════════════════════════════════════════════════
import { ApiError, api, qs } from './api'

import type { GameListItem, CafeDetail, CafeListItem, GameDetail, Package, TopRatedGame, AddressInput, CafeApplicationInput, CafeAvailabilitySlot, CafeInput, CafeReservationCreated, CafeReservationInput, MyCafeReservation, MyCoupon, CreateOrderInput, CreateReviewInput, FinalizeSelectionsInput, GameInput, OrderItemStatus, OrderQuery, RegisterInput, ReturnInspectionInput } from './types'




// كاش بسيط بالذاكرة للبيانات العامة اللي بتنطلب من أكتر من صفحة.
const cache = new Map<string, { at: number; promise: Promise<unknown> }>()
const TTL = 60_000

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.promise as Promise<T>
  const promise = load().catch((err) => {
    cache.delete(key)
    throw err
  })
  cache.set(key, { at: Date.now(), promise })
  return promise
}

export const invalidate = (key: 'games' | 'categories' | 'top-rated') => cache.delete(key)

export const authApi = {
  me: async (signal?: AbortSignal) => {
    const response = await api.get('/auth/me', { signal })
    // Backend returns {user: {...}}, extract user object
    return response?.user || response
  },
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password })
    // Backend returns {user: {...}}, extract user object
    return response?.user || response
  },
  /** user = null يعني لازم تأكيد الإيميل بكود OTP */
  register: (input: RegisterInput) => api.post('/auth/register', input),
  verifyOtp: (email: string, otp: string) => api.post('/auth/verify-otp', { email, otp }),
  resendOtp: (email: string) => api.post('/auth/resend-otp', { email }),
  logout: () => api.post('/auth/logout'),
}

export const gamesApi = {
  /**
   * كل الألعاب من Backend
   */
  list: (signal?: AbortSignal) => cached('games', () => api.get('/games', { signal })),
  /** صفحة ألعاب (10) من السيرفر مع فلترة: q (بالاسم)، category_id، level_game. cursor من الصفحة السابقة. */
  page: (
    query: {
      q?: string
      category_id?: number | string
      level_game?: string
      sort?: string
      min_players?: number
      max_players?: number
      min_duration?: number
      max_duration?: number
      min_age?: number
      max_age?: number
      cursor?: string
    },
    signal?: AbortSignal,
  ) =>
    api.get<Omit<ApiSchemas['GamePageDto'], 'items'> & { items: GameListItem[] }>(`/games${qs(query)}`, { signal }),
  topRated: (signal?: AbortSignal) => cached('top-rated', () => api.get<TopRatedGame[]>('/games/top-rated', { signal })),
  get: (id: number | string, signal?: AbortSignal) => api.get<GameDetail>(`/games/${id}`, { signal }),

  // ── إدارة (مدير): /admin/games ──
  /**
   * إنشاء لعبة مع صورها
   */
  create: async (input: GameInput, files: File[], primaryIndex: number) => {
    const formData = new FormData()
    Object.entries(input).forEach(([key, value]) => {
      if (value !== undefined && value !== null) formData.append(key, String(value))
    })
    ;(await shrinkImages(files)).forEach((file) => formData.append('files', file))
    formData.append('primary_index', String(primaryIndex))
    return api.postForm('/admin/games', formData)
  },
  update: (id: number, input: Partial<GameInput>) => api.patch(`/admin/games/${id}`, input),
  /** حذف ناعم */
  remove: (id: number) => api.del(`/admin/games/${id}`),
  /** استرجاع لعبة محذوفة */
  restore: (id: number) => api.post(`/admin/games/${id}/restore`),
  /** رفع صور إضافية */
  addMedia: async (id: number, files: File[], primaryIndex?: number) => {
    const formData = new FormData()
    ;(await shrinkImages(files)).forEach((file) => formData.append('files', file))
    if (primaryIndex !== undefined) formData.append('primary_index', String(primaryIndex))
    return api.postForm(`/admin/games/${id}/media`, formData)
  },
  removeMedia: (id: number, mediaId: number) => api.del(`/admin/games/${id}/media/${mediaId}`),
}

export const categoriesApi = {
  list: (signal?: AbortSignal) => cached('categories', () => api.get('/categories', { signal })),
  create: (input: { name: string; description?: string | null }) => api.post('/categories', input),
  update: (id: number, input: { name?: string; description?: string | null }) => api.patch(`/categories/${id}`, input),
  remove: (id: number) => api.del(`/categories/${id}`),
}

export const cafesApi = {
  list: (signal?: AbortSignal) => api.get<CafeListItem[]>('/cafes', { signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get<CafeDetail>(`/cafes/${id}`, { signal }),
}

export const adminCafesApi = {
  list: (signal?: AbortSignal) => api.get('/cafes', { signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get(`/cafes/${id}`, { signal }),
  /** إنشاء مقهى مع صور اختيارية - TODO: Backend endpoint not available yet */
  create: (_input: Omit<CafeInput, 'status'> & { status?: CafeInput['status'] }, _files: File[], _primaryIndex?: number) => {
    return Promise.reject(new Error('Admin cafe creation endpoint not implemented'))
  },
  update: (id: number, input: Partial<CafeInput>) => api.patch(`/cafes/${id}`, input),
  remove: (id: number) => api.patch(`/cafes/${id}/deactivate`),
  addMedia: async (id: number, files: File[], primaryIndex?: number) => {
    const formData = new FormData()
    ;(await shrinkImages(files)).forEach((file) => formData.append('files', file))
    if (primaryIndex !== undefined) formData.append('primary_index', String(primaryIndex))
    return api.postForm(`/cafes/${id}/media`, formData)
  },
  removeMedia: (id: number, mediaId: number) => api.del(`/cafes/${id}/media/${mediaId}`),
  setGames: (_id: number, _gameIds: number[]) => {
    return Promise.reject(new Error('Set cafe games endpoint not implemented'))
  },
}

export const addressesApi = {
  list: async (signal?: AbortSignal) => {
    const response = await api.get('/addresses', { signal })
    // Backend returns {addresses: [...]}
    return response?.addresses || []
  },
  create: (input: AddressInput) => api.post('/addresses', input),
  update: (id: number, input: Partial<AddressInput>) => api.patch(`/addresses/${id}`, input),
  remove: (id: number) => api.del(`/addresses/${id}`),
}


export const ordersApi = {
  create: (input: CreateOrderInput) => api.post('/orders', input),
  /** تسعير بدون إنشاء طلب (رسوم الإيجار والتأمين والخصم والمجموع) */
  quote: (input: Omit<CreateOrderInput, 'address'> & { address?: string }) => api.post('/orders/quote', input),
  list: (query: OrderQuery, signal?: AbortSignal) => api.get(`/orders${qs(query)}`, { signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get(`/orders/${id}`, { signal }),
  /** إلغاء طلبي: بس وهو «قيد المراجعة» (كل ألعابه PENDING). بيرجع الطلب ملغي، والكوبون برجع للزبون */
  cancel: (id: number | string) => api.post(`/orders/${id}/cancel`),
}

export const adminOrdersApi = {
  list: (query: OrderQuery, signal?: AbortSignal) => api.get(`/admin/orders${qs(query)}`, { signal }),
  get: (id: number | string, signal?: AbortSignal) => api.get(`/admin/orders/${id}`, { signal }),
  updateItemStatus: (orderId: number, itemId: number, status: OrderItemStatus) =>
    api.patch(`/admin/orders/${orderId}/items/${itemId}/status`, { status }),
  /** إلغاء طلب قبل ما يطلع من المحل (كل ألعابه PENDING أو CONFIRMED أو PREPARING) */
  cancel: (id: number | string) => api.post(`/admin/orders/${id}/cancel`),
}

/** ── المفضلة ── */
export const favoritesApi = {
  /** كل معرّفات الألعاب المفضلة */
  list: async (signal?: AbortSignal): Promise<number[]> => {
    const response = await api.get('/favorites', { signal })
    // Backend returns paginated {items: [...], total: X}
    // Extract game IDs from items
    if (response && typeof response === 'object' && 'items' in response && Array.isArray(response.items)) {
      return (response.items as { game_id: number }[]).map((fav) => fav.game_id)
    }
    // Fallback if already an array of IDs
    return Array.isArray(response) ? response : []
  },
  /** إضافة مفضلة */
  add: (gameId: number) => api.post(`/favorites/${gameId}`),
  /** إزالة مفضلة */
  remove: (gameId: number) => api.del(`/favorites/${gameId}`),
}

/** حذف أي مراجعة (أدمن) */
export const adminReviewsApi = {
  remove: (reviewId: number) => api.del(`/admin/reviews/${reviewId}`),
}

export const reviewsApi = {
  /** جلب تعليقات لعبة */
  list: (gameId: number | string, signal?: AbortSignal) => api.get(`/games/${gameId}/reviews`, { signal }),
  /** إضافة تعليق */
  create: (gameId: number | string, input: CreateReviewInput) => api.post(`/games/${gameId}/reviews`, input),
  /** تعديل تعليق */
  update: (reviewId: number, input: CreateReviewInput) => api.patch(`/reviews/${reviewId}`, input),
  /** حذف تعليق */
  remove: (reviewId: number) => api.del(`/reviews/${reviewId}`),
}

/* ═══════════════════════ الباقات (عام) ═══════════════════════ */
export const packagesApi = {
  /** الباقات الفعّالة — فلترة اختيارية حسب النوع */
  list: (kind?: 'B2C' | 'B2B', signal?: AbortSignal) => api.get<Package[]>(`/packages${kind ? qs({ kind }) : ''}`, { signal }),
}

/* ═══════════════════════ الاشتراكات ═══════════════════════ */
export const subscriptionsApi = {
  /** اشتراكاتي */
  me: (signal?: AbortSignal) => api.get('/subscriptions/me', { signal }),
  /** إنشاء طلب اشتراك B2C */
  create: (packageId: number) => api.post('/subscriptions', { package_id: packageId }),
  /** إنشاء طلب اشتراك B2B */
  createForCafe: (packageId: number) => api.post('/cafes/me/subscription', { package_id: packageId }),
  /** إلغاء اشتراكي */
  cancel: (id: number) => api.patch(`/subscriptions/${id}/cancel`),
  /** كتالوج الألعاب */
  catalog: (signal?: AbortSignal) => api.get('/subscriptions/games/catalog', { signal }),
  /** اختياراتي المحفوظة */
  selections: (id: number, signal?: AbortSignal) => api.get(`/subscriptions/${id}/selections`, { signal }),
  /** تثبيت اختيارات الأسابيع الأربعة */
  finalize: (id: number, input: FinalizeSelectionsInput) => api.post(`/subscriptions/${id}/selections`, input),
  /** تعديل اختيار أسبوع واحد */
  updateWeek: (id: number, week: number, games: { game_id: number; quantity: number }[]) =>
    api.patch(`/subscriptions/${id}/weeks/${week}/selections`, { games }),
}

/* ═══════════════════════ إدارة الاشتراكات (مدير) ═══════════════════════ */
export const adminSubscriptionsApi = {
  /** طلبات الاشتراك، مع فلتر اختياري بالحالة */
  list: (params: { status?: string } = {}, signal?: AbortSignal) =>
    api.get(`/admin/subscriptions${qs(params)}`, { signal }),
  /** تفاصيل اشتراك مع ألعاب كل أسبوع ورقم طلبه */
  get: (id: number, signal?: AbortSignal) => api.get(`/admin/subscriptions/${id}`, { signal }),
  /** قبول طلب PENDING (بعد استلام الدفعة) */
  approve: (id: number) => api.patch(`/admin/subscriptions/${id}/approve`),
  /** رفض طلب PENDING */
  reject: (id: number) => api.patch(`/admin/subscriptions/${id}/reject`),
  /** تسجيل إنو الأدمن دفع الاسترجاع (بس لـ refund_status = PENDING، ما بيتراجع عنه). الدفع نفسه برّا النظام */
  refund: (id: number): Promise<{ id: number; refund_status: 'COMPLETED'; refund_amount: string; refunded_at: string }> =>
    api.patch(`/admin/subscriptions/${id}/refund`),
}

/* ═══════════════════════ طلبات انضمام المقاهي ═══════════════════════ */
export const cafeApplicationsApi = {
  /** تقديم طلب انضمام مقهى */
  submit: (input: CafeApplicationInput, image?: File) => {
    const formData = new FormData()
    Object.entries(input).forEach(([key, value]) => {
      if (value !== undefined && value !== null) formData.append(key, String(value))
    })
    if (image) formData.append('image', image)
    return api.postForm('/cafe-applications', formData)
  },
  /** طلباتي */
  listMine: (signal?: AbortSignal) => api.get('/cafe-applications', { signal }),
}

/* ═══════════════════════ إدارة طلبات المقاهي (مدير) ═══════════════════════ */
export const adminCafeApplicationsApi = {
  /** قائمة طلبات المقاهي (cursor pagination + فلتر اختياري بالحالة) */
  list: (params: { status?: string; cursor?: string } = {}, signal?: AbortSignal) =>
    api.get(`/admin/cafe-applications${qs(params)}`, { signal }),
  /** قبول طلب وإنشاء المقهى */
  approve: (id: number) => api.patch(`/admin/cafe-applications/${id}/approve`),
  /** رفض طلب مع سبب */
  reject: (id: number, reason: string) => api.patch(`/admin/cafe-applications/${id}/reject`, { reason }),
}

/* ═══════════════════════ إحصائيات المدير ═══════════════════════ */
export type StatsPeriod = 'week' | 'month' | 'year' | 'all' | 'custom'
export interface StatsParams {
  period?: StatsPeriod
  /** للفترة المخصصة فقط، بصيغة YYYY-MM-DD */
  from?: string
  to?: string
  /** 1..50 */
  limit?: number
}

export const adminStatisticsApi = {
  /** لوحة المعلومات الكاملة (كل المؤشرات برد واحد) */
  dashboard: (params: StatsParams = {}, signal?: AbortSignal) =>
    api.get(`/admin/statistics/dashboard${qs({ ...params })}`, { signal }),
  overview: (params: StatsParams = {}, signal?: AbortSignal) =>
    api.get(`/admin/statistics/overview${qs({ ...params })}`, { signal }),
  revenue: (params: StatsParams = {}, signal?: AbortSignal) =>
    api.get(`/admin/statistics/revenue${qs({ ...params })}`, { signal }),
  topGames: (params: StatsParams = {}, signal?: AbortSignal) =>
    api.get(`/admin/statistics/top-games${qs({ ...params })}`, { signal }),
  orders: (params: StatsParams = {}, signal?: AbortSignal) =>
    api.get(`/admin/statistics/orders${qs({ ...params })}`, { signal }),
  inventory: (params: StatsParams = {}, signal?: AbortSignal) =>
    api.get(`/admin/statistics/inventory${qs({ ...params })}`, { signal }),
}

/* ═══════════════════════ فحص المرتجعات (مدير) ═══════════════════════ */
export const adminReturnInspectionsApi = {
  /** فحص لعبة مرجعة وإنهاء العنصر */
  inspect: (orderId: number, itemId: number, input: ReturnInspectionInput) =>
    api.post(`/admin/orders/${orderId}/items/${itemId}/return-inspection`, input),
}

/* ═══════════════════════ حجوزات المقاهي ═══════════════════════ */

/** الرد الحقيقي { date, duration_minutes, available_slots: [{ start_time, end_time }] }؛
 *  منقبل كمان مصفوفة نصوص 'HH:MM' أو عناصر فيها time، احتياطاً. */
function toSlots(data: unknown): CafeAvailabilitySlot[] {
  const obj = (data ?? {}) as Record<string, unknown>
  const list = Array.isArray(data) ? data : (obj.available_slots ?? obj.slots ?? obj.available_times ?? [])
  if (!Array.isArray(list)) return []
  return list
    .map((x): CafeAvailabilitySlot => {
      if (typeof x === 'string') return { start_time: x, end_time: null }
      const o = (x ?? {}) as Record<string, unknown>
      const start = o.start_time ?? o.time ?? o.start ?? ''
      const end = o.end_time ?? o.end ?? null
      return { start_time: String(start), end_time: typeof end === 'string' ? end.slice(0, 5) : null }
    })
    .filter((s) => /^\d{2}:\d{2}/.test(s.start_time))
    .map((s) => ({ ...s, start_time: s.start_time.slice(0, 5) }))
}

/** لازم جلسة زبون: 401 بدون دخول، 403 لحساب غير زبون (أدمن) */
export const cafeReservationsApi = {
  /** أوقات البداية المتاحة للعبة بالمقهى بتاريخ معيّن (404 إذا اللعبة مو عرف المقهى) */
  availability: async (cafeId: number, gameId: number, date: string, signal?: AbortSignal): Promise<CafeAvailabilitySlot[]> =>
    toSlots(await api.get(`/cafes/${cafeId}/games/${gameId}/availability${qs({ date })}`, { signal })),
  /** إنشاء حجز وتأكيده فوراً (409 إذا الوقت انحجز) */
  create: (cafeId: number, gameId: number, input: CafeReservationInput): Promise<CafeReservationCreated> =>
    api.post(`/cafes/${cafeId}/games/${gameId}/reservations`, input),
  /** حجوزاتي، الأحدث أولاً. إذا الراوت لسا مو منشور (404) منرجّع قائمة فاضية */
  mine: async (signal?: AbortSignal): Promise<MyCafeReservation[]> => {
    try {
      const res = await api.get('/cafe-reservations/me', { signal })
      return Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : []
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return []
      throw err
    }
  },
  /** إلغاء حجزي */
  cancel: (reservationId: number) => api.patch(`/cafe-reservations/${reservationId}/cancel`),
}

/* ═══════════════════════ إدارة حجوزات المقاهي (مدير) ═══════════════════════ */
export const adminCafeReservationsApi = {
  /** إلغاء أي حجز */
  cancel: (reservationId: number) => api.patch(`/admin/cafe-reservations/${reservationId}/cancel`),
}

/* ═══════════════════════ أوقات الحجز بالمقاهي (مدير) ═══════════════════════ */
export const adminCafeBookingSlotsApi = {
  /** جلب أوقات الحجز المضبوطة */
  get: (cafeId: number, signal?: AbortSignal) => api.get(`/admin/cafes/${cafeId}/booking-slots`, { signal }),
  /** تعيين أوقات الحجز الأسبوعية */
  set: (cafeId: number, slots: { day: number; start_time: string }[]) =>
    api.put(`/admin/cafes/${cafeId}/booking-slots`, { slots }),
}

/* ═══════════════════════ الكوبونات ═══════════════════════ */
export const couponsApi = {
  /** كوبوناتي (الأحدث أولاً، حتى 100). الرد { items, next_cursor } وطبقة api بترجّع items بس */
  listMine: async (signal?: AbortSignal): Promise<MyCoupon[]> => {
    const res = await api.get(`/coupons/me${qs({ limit: 100 })}`, { signal })
    return Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : []
  },
}

/* ═══════════════════════ إدارة الكوبونات (مدير) ═══════════════════════ */
export const adminCouponsApi = {
  /** قائمة الكوبونات مع فلاتر */
  list: (params: { customer_id?: number; status?: string } = {}, signal?: AbortSignal) =>
    api.get(`/admin/coupons${qs(params)}`, { signal }),
  /** إلغاء تفعيل كوبون */
  deactivate: (couponId: number) => api.patch(`/admin/coupons/${couponId}/deactivate`),
}

/* ═══════════════════════ المساعد الذكي ═══════════════════════ */
export const assistantApi = {
  /** إرسال رسالة للمساعد (لازم تسجيل دخول). الواجهة بتبعت آخر الرسائل لأن السيرفر ما بيحفظ المحادثة */
  chat: (message: string, history: { role: 'user' | 'assistant'; content: string }[] = []): Promise<AssistantChatResponse> =>
    api.post('/assistant/chat', { message, history }),
  /** تأكيد الطلب اللي جهّزه المساعد (بزر «تأكيد») */
  confirm: (draftId: string): Promise<AssistantConfirmResponse> => api.post('/assistant/confirm', { draft_id: draftId }),
  /** إلغاء الطلب اللي جهّزه المساعد */
  cancel: (draftId: string): Promise<{ cancelled: boolean; message: string }> => api.post('/assistant/cancel', { draft_id: draftId }),
}

export interface AssistantPendingAction {
  draft_id: string
  expires_in_seconds: number
  summary: {
    order_type?: 'RENTAL' | 'PURCHASE' | string
    items?: {
      game_id?: number
      name: string
      quantity: number
      unit_price?: string | number
      line_total?: string | number
      rental_days?: number
      start_date?: string
      end_date?: string
    }[]
    address?: string
    subtotal?: string | number
    discount?: string | number
    total?: string | number
    coupon_code?: string | null
    [key: string]: unknown
  }
}
/** لعبة رشّحها كريم: كل القيم من قاعدة البيانات وقت الرد، إلا reason (سطر كريم ليش بتناسب) */
export interface AssistantGameCard {
  game_id: number
  name: string
  image_url: string | null
  reason: string
  rental_price_per_day: string
  purchase_price: string
  available_quantity: number
  min_players: number
  max_players: number
  play_duration_minutes: number
  min_age: number
  level_game: string
}
export interface AssistantChatResponse {
  reply: string
  pending_action?: AssistantPendingAction | null
  /** 1–3 ألعاب بتنعرض ككروت تحت الرد (من الباك إند) */
  games?: AssistantGameCard[]
}
export interface AssistantConfirmResponse { status: 'created' | 'failed' | 'expired'; message: string; order?: { id?: number; status?: string; total_amount?: number } }
