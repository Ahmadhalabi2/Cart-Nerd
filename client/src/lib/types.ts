// أنواع البيانات كما يرجعها الباك إند (NestJS) — الحقول بصيغة snake_case متل الـ API تماماً.

export type Role = 'CUSTOMER' | 'ADMIN'

export interface User {
  id: number
  name: string
  role: Role | string
  email: string
  phone: string
}

export type GameStatus = 'ACTIVE' | 'INACTIVE'
export type GameLevel = 'EASY' | 'MEDIUM' | 'HARD'
export type GameTier = 'A' | 'B' | 'C'

interface GameBase {
  id: number
  name: string
  description: string
  category_id: number
  /** رقم عشري كنص، مثال "35.00" */
  purchase_price: string
  rental_price_per_day: string
  available_quantity: number
  status: GameStatus
  min_age: number
  level_game: GameLevel
  /** ما عاد يرجع بقائمة الألعاب (اختياري) */
  subscription_tier?: GameTier
  min_players: number
  max_players: number
  play_duration_minutes: number
}

export interface GameListItem extends GameBase {
  primary_image_url: string | null
}

export interface TopRatedGame extends GameListItem {
  rating_avg: string
  rating_count: number
}

export type MediaType = 'IMAGE' | 'VIDEO' | 'PDF'

export interface Media {
  id: number
  url: string
  media_type: MediaType
  is_primary: boolean
}

export interface GameDetail extends GameBase {
  created_at: string
  updated_at: string
  /** موجود بردود الأدمن بس (GET /admin/games) */
  stock_quantity?: number
  rented_quantity?: number
  media: Media[]
}

/** رد عمليات أدمن الألعاب (POST/PATCH /admin/games) */
export interface AdminGameResponse {
  id: number
  name: string
  description: string
  category_id: number
  purchase_price: string
  rental_price_per_day: string
  stock_quantity: number
  rented_quantity: number
  available_quantity: number
  status: GameStatus
  min_age: number
  level_game: GameLevel
  min_players: number
  max_players: number
  play_duration_minutes: number
  subscription_tier: GameTier
  updated_at: string
  media: Media[]
}
/** عنصر مفضلة كما يرجعه GET /favorites */
export interface FavoriteGame {
  game_id: number
  name: string
  primary_image: string | null
  purchase_price: string
  rental_price_per_day: string
  status: GameStatus
  is_favorite: true
}

/** جسم إنشاء/تعديل لعبة: مطابق لـ CreateGameDto بالسيرفر (الأسعار نص عشري "19.99") */
export interface GameInput {
  name: string
  description: string
  category_id: number
  purchase_price: string
  rental_price_per_day: string
  stock_quantity: number
  status: GameStatus
  min_age: number
  level_game: GameLevel
  min_players: number
  max_players: number
  play_duration_minutes: number
  subscription_tier: GameTier
}

export interface Category {
  id: number
  name: string
  description: string | null
}

export interface Cafe {
  id: number
  name: string
  description: string
  opens_at: string
  closes_at: string
  address: string
  phone: string
  status: 'ACTIVE' | 'INACTIVE'
}

export interface CafeListItem extends Cafe {
  primary_image_url: string | null
  /** متوسط التقييم: السيرفر ما بيبعتو حالياً، وما منعرض تقييم بدونه */
  rating_avg?: string | number | null
}

export interface CafeDetail extends Cafe {
  media: Media[]
  games: GameListItem[]
}

/** جسم إنشاء/تعديل مقهى — مطابق لـ AdminCreateCafeDto بالسيرفر */
export interface CafeInput {
  name: string
  description: string
  opens_at: string   // HH:MM
  closes_at: string  // HH:MM
  address: string
  phone: string
  status: 'ACTIVE' | 'INACTIVE'
}

/** رد عمليات أدمن المقاهي */
export interface CafeAdminResponse extends Cafe {
  media: Media[]
}

export interface AddressLocation {
  latitude: number
  longitude: number
}

export interface Address {
  id: number
  address: string
  city: string
  location: AddressLocation
  notes: string | null
}

export type AddressInput = Omit<Address, 'id'>

export type OrderType = 'RENTAL' | 'PURCHASE'
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'DELIVERING' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED'
export type OrderItemStatus = 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'DELIVERING' | 'DELIVERED' | 'RETURNED' | 'COMPLETED' | 'CANCELLED'

export interface OrderSummary {
  id: number
  user_id?: number
  order_type: OrderType
  status: OrderStatus
  total_amount: number
  created_at: string
}

export interface Rental {
  id: number
  order_item_id: number
  start_date: string
  due_date: string
  actual_return_date: string | null
  created_at: string
}

export interface OrderItem {
  id: number
  game_id: number
  game_name: string | null
  quantity: number
  item_type: OrderType
  unit_price: number
  rental_duration?: number | null
  subtotal: number
  status: OrderItemStatus
  rental?: Rental | null
}

export interface Order {
  id: number
  user_id: number
  address_id: number | null
  address_snapshot: string
  user_coupon_id: number | null
  /** طلب أسبوعي من اشتراك: ما بينلغى لحالو (بينلغى مع الاشتراك) */
  subscription_id?: number | null
  order_type: OrderType
  status: OrderStatus
  discount_amount: number
  /** تأمين مسترد عند الإرجاع (25% من رسوم الإيجار)، داخل total_amount */
  security_deposit_total?: number
  total_amount: number
  created_at: string
  updated_at: string
  items: OrderItem[]
}

/** جسم POST /admin/orders/:id/items/:itemId/return-inspection */
export interface ReturnInspectionInput {
  condition: 'GOOD' | 'DAMAGED' | 'MISSING_PARTS' | 'UNUSABLE'
  /** السليم + المتضرر = كمية العنصر */
  good_quantity: number
  damaged_quantity: number
  /** مطلوبة لكل حالة غير GOOD، حتى 1000 حرف */
  notes?: string | null
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

export interface OrderQuery {
  page?: number
  limit?: number
  order_type?: OrderType
  status?: OrderStatus
}

export interface CreateOrderItemInput {
  game_id: number
  quantity: number
  /** إيجار فقط: عدد الأيام (1..30) */
  rental_duration?: number
  /** إيجار فقط: YYYY-MM-DD، اليوم حتى اليوم +7 */
  requested_start_date?: string
  /** إيجار فقط: YYYY-MM-DD، تاريخ الإرجاع = البدء + المدة */
  requested_end_date?: string
}

export interface CreateOrderInput {
  order_type: OrderType
  address: string
  /** كود كوبون من كوبوناتي (GET /coupons/me): للإيجار بس، أو null بدون كوبون */
  coupon_code?: string | null
  /** المبلغ المعروض للزبون (من /orders/quote)؛ إذا تغيّر السعر الباك بيرد 409 */
  expected_total_amount?: number
  items: CreateOrderItemInput[]
}

/* ───────────────────────── الكوبونات ───────────────────────── */

/** AVAILABLE = فيك تستعمله هلق. الحالة محسوبة بالسيرفر من التواريخ */
export type CouponStatus = 'AVAILABLE' | 'USED' | 'EXPIRED' | 'INACTIVE' | 'SCHEDULED'

/** كوبون مخصص لحسابي كما يرجعه GET /coupons/me */
export interface MyCoupon {
  /** رقم الكوبون المخصص للحساب (user_coupon) */
  id: number
  coupon_id: number
  code: string
  name: string
  discount_type: 'PERCENTAGE' | 'FIXED'
  /** رقم عشري كنص، مثال "10.00" */
  discount_value: string
  min_order_amount: string
  applicable_to: 'RENTAL' | 'PURCHASE' | 'BOTH'
  status: CouponStatus
  valid_from: string
  expires_at: string | null
  used_at: string | null
  created_at: string
}

export interface RegisterInput {
  name: string
  email: string
  password: string
  phone: string
}

export interface Review {
  id: number
  game_id: number
  user_name: string
  rating: number
  comment: string | null
  created_at: string
}

export interface ReviewsPage {
  items: Review[]
  total: number
  reviews_count: number
  average_rating: number | null
  page: number
  limit: number
}

export interface CreateReviewInput {
  rating: number
  comment?: string
}

/* ───────────────────────── الباقات والاشتراكات ───────────────────────── */

export type PackageKind = 'B2C' | 'B2B'

export interface Package {
  id: number
  name: string
  kind: PackageKind
  /** عدد الألعاب في كل مجموعة أسبوعية */
  games_per_week: number
  /** حد ألعاب الفئة C بالمجموعة الأسبوعية */
  max_c_games: number
  /** سعر فترة الاشتراك (4 توصيلات) */
  monthly_price: string
}

export type SubscriptionStatus =
  | 'PENDING' | 'APPROVED' | 'ACTIVE' | 'COMPLETED'
  | 'REJECTED' | 'CANCELLED' | 'EXPIRED'

export type RefundStatus = 'NOT_REQUIRED' | 'PENDING' | 'COMPLETED'
export type RefundReason =
  | 'CUSTOMER_CANCELLATION' | 'ADMIN_CANCELLATION' | 'SELECTION_DEADLINE_EXPIRED'

/** اشتراك كما يرجعه GET /subscriptions/me (حقول الجدول + معلومات الباقة والمقهى) */
export interface Subscription {
  id: number
  user_id: number
  package_id: number
  cafe_id: number | null
  status: SubscriptionStatus
  package_price_snapshot: string
  handled_by: number | null
  admin_approved_at: string | null
  selection_deadline_at: string | null
  games_finalized_at: string | null
  first_delivery_at: string | null
  cancelled_at: string | null
  refund_status: RefundStatus
  refund_amount: string
  refund_reason: RefundReason | null
  refunded_at: string | null
  created_at: string
  updated_at: string
  /* من الـ JOIN */
  package_name: string
  package_kind: PackageKind
  games_per_week: number
  max_c_games: number
  cafe_name?: string | null
  /** اسم المشترك: بيظهر بلوحة الإدارة إذا الباك بعتو (GET /admin/subscriptions) */
  user_name?: string | null
  user_email?: string | null
  user?: { name?: string | null; email?: string | null } | null
  /** حقول قائمة الأدمن (GET /admin/subscriptions) */
  customer_name?: string | null
  customer_email?: string | null
  customer_phone?: string | null
  handled_by_name?: string | null
}

/** رد POST /subscriptions — طلب اشتراك جديد PENDING */
export interface SubscriptionCreated {
  id: number
  user_id: number
  package_id: number
  cafe_id: number | null
  status: SubscriptionStatus
  package_price_snapshot: string
  created_at: string
}

/** لعبة من كتالوج الاشتراكات (GET /subscriptions/games/catalog) */
export interface SubscriptionCatalogGame {
  id: number
  name: string
  subscription_tier: 'A' | 'B' | 'C'
  primary_image_url: string | null
  min_players: number
  max_players: number
  play_duration_minutes: number
  rental_price_per_day: string
  status: GameStatus
}

export interface SubscriptionCatalog {
  A: SubscriptionCatalogGame[]
  B: SubscriptionCatalogGame[]
  C: SubscriptionCatalogGame[]
}

/** أسبوع محفوظ من GET /subscriptions/:id/selections */
export interface SubscriptionWeekSelection {
  week_number: number
  order_id: number | null
  order_status: OrderStatus | null
  scheduled_delivery_at: string | null
  games: {
    game_id: number
    name: string
    quantity: number
    subscription_tier: 'A' | 'B' | 'C'
    primary_image_url: string | null
  }[]
}

export interface SubscriptionSelections {
  subscription_id: number
  status: SubscriptionStatus
  first_delivery_at: string | null
  weeks: SubscriptionWeekSelection[]
}

/** جسم POST /subscriptions/:id/selections */
export interface FinalizeSelectionsInput {
  first_delivery_at: string
  /** مطلوب للاشتراكات B2C فقط (B2B بياخد عنوان المقهى) */
  address?: string
  weeks: {
    week_number: number
    games: { game_id: number; quantity: number }[]
  }[]
}

export interface FinalizeResult {
  id: number
  status: 'ACTIVE'
  games_finalized_at: string
  first_delivery_at: string
  weekly_orders_created: number
}

/** رد PATCH /subscriptions/:id/cancel */
export interface CancelSubscriptionResult {
  subscription_id: number
  status: 'CANCELLED'
  cancelled_at: string
  refund_status: RefundStatus
  refund_amount: string
  refund_reason: RefundReason | null
}

/* ───────────────────────── حجوزات ألعاب المقاهي ───────────────────────── */

export type CafeReservationStatus = 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'

/** وقت بداية متاح من GET /cafes/:cafeId/games/:gameId/availability (بتوقيت دمشق) */
export interface CafeAvailabilitySlot {
  start_time: string        // HH:MM
  end_time: string | null   // HH:MM
}

/** جسم POST /cafes/:cafeId/games/:gameId/reservations (الحجز بيتأكد فوراً) */
export interface CafeReservationInput {
  customer_name: string
  customer_phone: string
  players_count: number
  date: string        // YYYY-MM-DD
  start_time: string  // HH:MM
}

/** رد إنشاء الحجز */
export interface CafeReservationCreated {
  id: number
  cafe_game_id: number
  customer_name: string
  customer_phone: string
  players_count: number
  starts_at: string
  ends_at: string
  status: CafeReservationStatus
}

/** حجز من GET /cafe-reservations/me (الأحدث أولاً) */
export interface MyCafeReservation {
  id: number
  cafe_id: number
  cafe_name: string
  cafe_address: string | null
  game_id: number
  game_name: string
  game_image_url: string | null
  date: string               // YYYY-MM-DD
  start_time: string         // HH:MM
  end_time: string | null    // HH:MM
  players_count: number
  customer_name: string
  customer_phone: string
  status: CafeReservationStatus | (string & {})
  created_at: string
}

/* ───────────────────────── طلبات انضمام المقاهي ───────────────────────── */

export type CafeApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface CafeApplication {
  id: number
  user_id: number
  name: string
  description: string | null
  opens_at: string
  closes_at: string
  address: string
  phone: string
  status: CafeApplicationStatus
  cafe_id: number | null
  rejection_reason: string | null
  created_at: string
  media: Media[]
}

export interface CafeApplicationInput {
  name: string
  description?: string
  opens_at: string
  closes_at: string
  address: string
  phone: string
}
