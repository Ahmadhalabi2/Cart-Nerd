import { adminOrdersApi, cafesApi } from '../../lib/endpoints'
import type { GameListItem, Order, OrderStatus, OrderSummary } from '../../lib/types'
import { loadCatalog } from '../Games/Games'

/**
 * بيانات لوحة التحكم، احتياطي لما يفشل /admin/statistics/dashboard، كلها من الـ API الموجود:
 * - كل ملخصات الطلبات (صفحات من 100) → الأعداد، القيم، الحالات، الرسم اليومي.
 * - تفاصيل آخر DETAIL_LIMIT طلب → الألعاب الأكتر طلباً، الإيجارات الحالية والمتأخرة.
 * - الكتالوج → المخزون المنخفض والألعاب الموقوفة.
 */
export const DETAIL_LIMIT = 40
const PAGE_SIZE = 100 // الحد الأعلى المسموح بالسيرفر
const MAX_PAGES = 50
const CONCURRENCY = 6

export const STATUS_FLOW: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'DELIVERING', 'DELIVERED', 'COMPLETED']

export interface DayPoint {
  date: Date
  key: string
  count: number
  amount: number
}

export interface ActiveRental {
  orderId: number
  itemId: number
  gameName: string
  quantity: number
  dueDate: Date
  overdueDays: number
}

export interface DashboardData {
  orders: OrderSummary[]
  totals: { count: number; amount: number; rentAmount: number; buyAmount: number; rentCount: number; buyCount: number }
  byStatus: Record<OrderStatus, number>
  days: DayPoint[]
  topGames: { name: string; quantity: number; rentals: number; purchases: number }[]
  activeRentals: ActiveRental[]
  overdue: ActiveRental[]
  detailSample: number
  games: GameListItem[]
  lowStock: GameListItem[]
  inactiveCount: number
  categoriesCount: number
  cafesCount: number
}

async function allOrderSummaries(signal?: AbortSignal): Promise<OrderSummary[]> {
  const all: OrderSummary[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await adminOrdersApi.list({ page, limit: PAGE_SIZE }, signal)
    all.push(...res.items)
    if (all.length >= res.total || res.items.length === 0) break
  }
  return all
}

/** تحميل بعدد طلبات متوازية محدود (ما منغرّق السيرفر) */
async function mapLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

export async function loadDashboard(signal?: AbortSignal, days = 14): Promise<DashboardData> {
  const [orders, catalog, cafes] = await Promise.all([
    allOrderSummaries(signal),
    loadCatalog(),
    cafesApi.list(signal).catch(() => []),
  ])

  // ── المجاميع ──
  const totals = { count: orders.length, amount: 0, rentAmount: 0, buyAmount: 0, rentCount: 0, buyCount: 0 }
  const byStatus = Object.fromEntries(STATUS_FLOW.map((s) => [s, 0])) as Record<OrderStatus, number>
  for (const o of orders) {
    // الطلب الملغي ما بينحسب مبيع: بس بينعدّ بحالته
    if (o.status === 'CANCELLED') {
      byStatus.CANCELLED = (byStatus.CANCELLED ?? 0) + 1
      totals.count--
      continue
    }
    const amount = Number(o.total_amount) || 0
    totals.amount += amount
    if (o.order_type === 'RENTAL') {
      totals.rentAmount += amount
      totals.rentCount++
    } else {
      totals.buyAmount += amount
      totals.buyCount++
    }
    byStatus[o.status] = (byStatus[o.status] ?? 0) + 1
  }

  // ── آخر N يوم ──
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const series: DayPoint[] = Array.from({ length: days }, (_, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - (days - 1 - i))
    return { date: d, key: dayKey(d), count: 0, amount: 0 }
  })
  const index = new Map(series.map((p) => [p.key, p]))
  for (const o of orders) {
    if (o.status === 'CANCELLED') continue
    const p = index.get(dayKey(new Date(o.created_at)))
    if (p) {
      p.count++
      p.amount += Number(o.total_amount) || 0
    }
  }

  // ── تفاصيل آخر الطلبات ──
  const recent = [...orders].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, DETAIL_LIMIT)
  const details = (
    await mapLimited(recent, CONCURRENCY, (o) => adminOrdersApi.get(o.id, signal).catch(() => null as Order | null))
  ).filter((d): d is Order => !!d)

  const gameAgg = new Map<string, { name: string; quantity: number; rentals: number; purchases: number }>()
  const activeRentals: ActiveRental[] = []
  const now = Date.now()
  for (const order of details) {
    for (const item of order.items) {
      const name = item.game_name ?? `#${item.game_id}`
      const g = gameAgg.get(name) ?? { name, quantity: 0, rentals: 0, purchases: 0 }
      g.quantity += item.quantity
      if (item.item_type === 'RENTAL') g.rentals += item.quantity
      else g.purchases += item.quantity
      gameAgg.set(name, g)

      // إيجار بدأ (انسلّم) وما رجع لسا
      const r = item.rental
      if (item.item_type === 'RENTAL' && r && r.start_date && !r.actual_return_date) {
        const due = new Date(r.due_date)
        const overdueDays = Math.floor((now - due.getTime()) / 86_400_000)
        activeRentals.push({ orderId: order.id, itemId: item.id, gameName: name, quantity: item.quantity, dueDate: due, overdueDays })
      }
    }
  }
  activeRentals.sort((a, b) => +a.dueDate - +b.dueDate)

  // ── المخزون ──
  const active = catalog.games.filter((g) => g.status === 'ACTIVE')
  const lowStock = active.filter((g) => g.available_quantity <= 1).sort((a, b) => a.available_quantity - b.available_quantity)

  return {
    orders,
    totals,
    byStatus,
    days: series,
    topGames: [...gameAgg.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    activeRentals,
    overdue: activeRentals.filter((r) => r.overdueDays > 0),
    detailSample: details.length,
    games: catalog.games,
    lowStock,
    inactiveCount: catalog.games.length - active.length,
    categoriesCount: catalog.categories.length,
    cafesCount: cafes.length,
  }
}
