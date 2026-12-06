import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../context/PreferencesContext'
import { errorMessage } from '../../lib/api'
import { adminCafeApplicationsApi, adminStatisticsApi, type StatsPeriod } from '../../lib/endpoints'
import { loadDashboard as loadOrdersDashboard } from './dashboardData'
import { usePageMeta } from '../../lib/usePageMeta'
import { Package, ShoppingCart, TrendUp, Users, CurrencyCircleDollar, GameController, Trophy, WarningCircle, ArrowRight, CreditCard, Shapes, Storefront } from '@phosphor-icons/react'
import './AdminDashboard.css'

interface DashboardStats {
  total_orders?: number
  total_revenue?: number
  total_customers?: number
  active_rentals?: number
  pending_orders?: number
  low_stock_games?: number
  overdue_rentals?: number
  pending_cafe_applications?: number
}

interface TopGame { name: string; quantity: number; orders_count: number }
interface TopCustomer { name: string; orders_count: number }
interface Extra {
  topGames: TopGame[]
  topCustomers: TopCustomer[]
  topCategories: { name: string; quantity: number }[]
  revenue: { bucket_start: string; total_amount: number }[]
  ordersChange: number | null
  revenueChange: number | null
}

const PERIODS: StatsPeriod[] = ['week', 'month', 'year', 'all']
const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const pct = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v))

/** شكل رد /admin/statistics/orders (الحقول اللي منستعملها بس؛ السيرفر ممكن يلفّها بـ data) */
interface StatsPayload {
  overview?: { total_orders?: unknown; total_amount?: unknown; unique_customers?: unknown }
  inventory?: { open_rental_items?: unknown; low_unrented_stock_games?: unknown; no_unrented_stock_games?: unknown; overdue_rental_items?: unknown; pending_orders?: unknown }
  orders?: { total_orders?: unknown; by_status?: Record<string, unknown> }
  top_games?: { rentals?: { name: string; quantity?: unknown; orders_count?: unknown }[] }
  top_customers?: { name: string; orders_count?: unknown }[]
  top_categories?: { name: string; quantity?: unknown }[]
  revenue?: { bucket_start: string; total_amount?: unknown }[]
  comparison?: { orders_change_percent?: unknown; revenue_change_percent?: unknown }
}
type StatsResponse = StatsPayload & { data?: StatsPayload }

export default function AdminDashboard() {
  const { t, language } = usePreferences()
  usePageMeta(
    t('لوحة المعلومات', 'Dashboard'),
    t('إحصائيات ومعلومات المتجر', 'Store statistics and information')
  )

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<DashboardStats>({})
  const [extra, setExtra] = useState<Extra | null>(null)
  const [period, setPeriod] = useState<StatsPeriod>('month')

  useEffect(() => {
    loadDashboard()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period])

  const loadFromStatistics = async () => {
    const [res, apps] = await Promise.all([
      adminStatisticsApi.dashboard({ period, limit: 5 }) as Promise<StatsResponse>,
      adminCafeApplicationsApi.list({ status: 'PENDING' }).catch(() => null),
    ])
    const d = res?.data ?? res
    if (!d || !d.overview) throw new Error('bad statistics shape')
    const ov = d.overview
    const inv = d.inventory ?? {}
    const appItems = Array.isArray(apps) ? apps : (apps as { items?: unknown[] } | null)?.items ?? []
    setStats({
      total_orders: num(ov.total_orders ?? d.orders?.total_orders),
      total_revenue: num(ov.total_amount),
      total_customers: num(ov.unique_customers),
      active_rentals: num(inv.open_rental_items),
      pending_orders: num(d.orders?.by_status?.PENDING ?? inv.pending_orders),
      low_stock_games: num(inv.low_unrented_stock_games) + num(inv.no_unrented_stock_games),
      overdue_rentals: num(inv.overdue_rental_items),
      pending_cafe_applications: appItems.length,
    })
    setExtra({
      topGames: (d.top_games?.rentals ?? []).map((g) => ({ name: g.name, quantity: num(g.quantity), orders_count: num(g.orders_count) })),
      topCustomers: (d.top_customers ?? []).map((c) => ({ name: c.name, orders_count: num(c.orders_count) })),
      topCategories: (d.top_categories ?? []).map((c) => ({ name: c.name, quantity: num(c.quantity) })),
      revenue: (d.revenue ?? []).map((r) => ({ bucket_start: r.bucket_start, total_amount: num(r.total_amount) })),
      ordersChange: pct(d.comparison?.orders_change_percent),
      revenueChange: pct(d.comparison?.revenue_change_percent),
    })
  }

  const loadDashboard = async () => {
    try {
      setLoading(true)
      setError(null)
      try {
        await loadFromStatistics()
        return
      } catch {
        setExtra(null) // نرجع للحساب من الطلبات
      }
      // الأرقام من الطلبات الفعلية (نفس مصدر صفحة الطلبات)، مو من endpoint الإحصائيات اللي شكل ردو غير موثّق
      const [d, apps] = await Promise.all([
        loadOrdersDashboard(),
        adminCafeApplicationsApi.list({ status: 'PENDING' }).catch(() => null),
      ])
      const appItems = Array.isArray(apps) ? apps : (apps as { items?: unknown[] } | null)?.items ?? []
      const customerIds = new Set(d.orders.map((o) => o.user_id).filter((id): id is number => id != null))
      setStats({
        total_orders: d.totals.count,
        total_revenue: d.totals.amount,
        total_customers: customerIds.size,
        active_rentals: d.activeRentals.length,
        pending_orders: d.byStatus.PENDING ?? 0,
        low_stock_games: d.lowStock.length,
        overdue_rentals: d.overdue.length,
        pending_cafe_applications: appItems.length,
      })
    } catch (err) {
      setError(errorMessage(err) || t('فشل تحميل البيانات', 'Failed to load data'))
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="admin-dashboard">
        <div className="loading-state">
          <div className="spinner" />
          <p>{t('جاري التحميل...', 'Loading...')}</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="admin-dashboard">
        <div className="error-state">
          <WarningCircle size={48} weight="duotone" />
          <p>{error}</p>
          <button onClick={loadDashboard} className="primary-btn">
            {t('إعادة المحاولة', 'Retry')}
          </button>
        </div>
      </div>
    )
  }

  const statCards = [
    {
      icon: <ShoppingCart weight="duotone" />,
      label: t('إجمالي الطلبات', 'Total Orders'),
      value: stats.total_orders || 0,
      change: extra?.ordersChange ?? null,
      color: 'purple',
      link: '/admin/orders',
    },
    {
      icon: <CurrencyCircleDollar weight="duotone" />,
      label: t('الإيرادات', 'Revenue'),
      value: (stats.total_revenue || 0).toLocaleString(),
      unit: t('ل.س', 'SYP'),
      change: extra?.revenueChange ?? null,
      color: 'gold',
    },
    {
      icon: <Users weight="duotone" />,
      label: t('عملاء لديهم طلبات', 'Customers with orders'),
      value: stats.total_customers || 0,
      color: 'blue',
    },
    {
      icon: <Package weight="duotone" />,
      label: t('إيجارات نشطة', 'Active Rentals'),
      value: stats.active_rentals || 0,
      color: 'green',
      link: '/admin/orders?type=rental',
    },
  ]

  const alerts = [
    {
      show: (stats.pending_orders || 0) > 0,
      icon: <ShoppingCart weight="duotone" />,
      text: t(`${stats.pending_orders} طلبات بانتظار المعالجة`, `${stats.pending_orders} pending orders`),
      link: '/admin/orders?status=PENDING',
      color: 'warning',
    },
    {
      show: (stats.overdue_rentals || 0) > 0,
      icon: <WarningCircle weight="duotone" />,
      text: t(`${stats.overdue_rentals} إيجارات متأخرة`, `${stats.overdue_rentals} overdue rentals`),
      link: '/admin/orders?overdue=true',
      color: 'danger',
    },
    {
      show: (stats.low_stock_games || 0) > 0,
      icon: <GameController weight="duotone" />,
      text: t(`${stats.low_stock_games} ألعاب قليلة المخزون`, `${stats.low_stock_games} low stock games`),
      link: '/admin/games',
      color: 'warning',
    },
    {
      show: (stats.pending_cafe_applications || 0) > 0,
      icon: <TrendUp weight="duotone" />,
      text: t(`${stats.pending_cafe_applications} طلبات مقاهي جديدة`, `${stats.pending_cafe_applications} new cafe applications`),
      link: '/admin/cafe-applications',
      color: 'info',
    },
  ]

  const activeAlerts = alerts.filter(a => a.show)

  const today = new Date().toLocaleDateString(language === 'ar' ? 'ar-SY' : 'en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  const quickLinks = [
    { to: '/admin/games', Icon: GameController, label: t('إدارة الألعاب', 'Manage games') },
    { to: '/admin/orders', Icon: ShoppingCart, label: t('الطلبات', 'Orders') },
    { to: '/admin/cafes', Icon: Trophy, label: t('المقاهي', 'Cafés') },
    { to: '/admin/cafe-applications', Icon: TrendUp, label: t('طلبات المقاهي', 'Café applications') },
    { to: '/admin/subscriptions', Icon: CreditCard, label: t('الاشتراكات', 'Subscriptions') },
    { to: '/admin/categories', Icon: Shapes, label: t('التصنيفات', 'Categories') },
  ]

  return (
    <div className="admin-dashboard">
      <header className="dashboard-header">
        <div>
          <span className="dashboard-eyebrow">{t('الإدارة', 'Admin')}</span>
          <h1>{t('لوحة المعلومات', 'Dashboard')}</h1>
          <p className="dashboard-subtitle">
            {t('نظرة عامة على أداء المتجر', 'Overview of store performance')} · <span className="dashboard-date">{today}</span>
          </p>
        </div>
        {extra && (
          <div className="dash-periods" role="group" aria-label={t('الفترة', 'Period')}>
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                className={`dash-period${period === p ? ' is-active' : ''}`}
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
              >
                {{ week: t('أسبوع', 'Week'), month: t('شهر', 'Month'), year: t('سنة', 'Year'), all: t('الكل', 'All'), custom: '' }[p]}
              </button>
            ))}
          </div>
        )}
        <Link to="/" className="dashboard-site-btn">
          <Storefront size={18} weight="duotone" aria-hidden="true" />
          {t('عرض الموقع', 'View site')}
        </Link>
      </header>

      {/* بطاقات الإحصائيات */}
      <section className="stat-cards" aria-label={t('الإحصائيات', 'Statistics')}>
        {statCards.map((card, i) => {
          const body = (
            <>
              <div className="stat-card-top">
                <span className="stat-card-icon">{card.icon}</span>
                {card.link && <ArrowRight size={16} className="stat-card-arrow dir-flip" aria-hidden="true" />}
              </div>
              <span className="stat-card-label">{card.label}</span>
              <span className="stat-card-value">
                {card.value}
                {card.unit && <small>{card.unit}</small>}
              </span>
              {card.change != null && (
                <span className={`stat-card-change ${card.change >= 0 ? 'is-up' : 'is-down'}`} dir="ltr">
                  {card.change >= 0 ? '▲' : '▼'} {Math.abs(card.change)}%
                </span>
              )}
            </>
          )
          return card.link ? (
            <Link key={i} to={card.link} className={`stat-card stat-card--${card.color} is-link`}>{body}</Link>
          ) : (
            <div key={i} className={`stat-card stat-card--${card.color}`}>{body}</div>
          )
        })}
      </section>

      {extra && (
        <div className="dashboard-split dashboard-split--even">
          <section className="dashboard-panel" aria-labelledby="dash-revenue">
            <div className="dashboard-panel-head"><h2 id="dash-revenue">{t('الإيرادات', 'Revenue')}</h2></div>
            {extra.revenue.some((r) => r.total_amount > 0) ? (
              <div className="dash-bars" dir="ltr">
                {extra.revenue.map((r) => {
                  const max = Math.max(...extra.revenue.map((x) => x.total_amount), 1)
                  return (
                    <span
                      key={r.bucket_start}
                      className="dash-bar"
                      style={{ height: `${Math.max((r.total_amount / max) * 100, 3)}%` }}
                      title={`${r.bucket_start.slice(0, 10)}: ${r.total_amount.toLocaleString()} ${t('ل.س', 'SYP')}`}
                    />
                  )
                })}
              </div>
            ) : (
              <p className="dashboard-empty">{t('ما في إيرادات بهالفترة.', 'No revenue in this period.')}</p>
            )}
          </section>

          <section className="dashboard-panel" aria-labelledby="dash-top">
            <div className="dashboard-panel-head"><h2 id="dash-top">{t('الأكثر طلباً بهالفترة', 'Top this period')}</h2></div>
            <h3 className="dash-sub">{t('الألعاب الأكثر إيجاراً', 'Most rented games')}</h3>
            {extra.topGames.length ? (
              <ol className="dash-rank">
                {extra.topGames.map((g, i) => (
                  <li key={i}><span>{g.name}</span><b>{g.quantity} <small>{t('مرة إيجار', 'rentals')}</small></b></li>
                ))}
              </ol>
            ) : <p className="dashboard-empty">{t('لا يوجد بعد', 'None yet')}</p>}
            <h3 className="dash-sub">{t('العملاء الأكثر طلباً', 'Customers with most orders')}</h3>
            {extra.topCustomers.length ? (
              <ol className="dash-rank">
                {extra.topCustomers.slice(0, 5).map((c, i) => (
                  <li key={i}><span>{c.name}</span><b>{c.orders_count} <small>{t('طلب', 'orders')}</small></b></li>
                ))}
              </ol>
            ) : <p className="dashboard-empty">{t('لا يوجد بعد', 'None yet')}</p>}
            <h3 className="dash-sub">{t('الفئات الأكثر طلباً', 'Most requested categories')}</h3>
            {extra.topCategories.length ? (
              <ol className="dash-rank">
                {extra.topCategories.slice(0, 5).map((c, i) => (
                  <li key={i}><span>{c.name}</span><b>{c.quantity} <small>{t('قطعة', 'items')}</small></b></li>
                ))}
              </ol>
            ) : <p className="dashboard-empty">{t('لا يوجد بعد', 'None yet')}</p>}
          </section>
        </div>
      )}

      <div className="dashboard-split">
        {/* التنبيهات */}
        <section className="dashboard-panel" aria-labelledby="dash-alerts">
          <div className="dashboard-panel-head">
            <h2 id="dash-alerts">{t('تحتاج انتباهك', 'Needs your attention')}</h2>
            {activeAlerts.length > 0 && <span className="dashboard-count">{activeAlerts.length}</span>}
          </div>
          {activeAlerts.length > 0 ? (
            <div className="alerts-list">
              {activeAlerts.map((alert, i) => (
                <Link key={i} to={alert.link} className={`alert-card alert-card--${alert.color}`}>
                  <span className="alert-icon">{alert.icon}</span>
                  <span className="alert-text">{alert.text}</span>
                  <ArrowRight size={16} className="dir-flip" aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty">{t('كل شي تمام، ما في شي معلّق.', 'All clear. Nothing is waiting for you.')}</p>
          )}
        </section>

        {/* روابط سريعة */}
        <section className="dashboard-panel" aria-labelledby="dash-quick">
          <div className="dashboard-panel-head">
            <h2 id="dash-quick">{t('روابط سريعة', 'Quick links')}</h2>
          </div>
          <div className="quick-links-grid">
            {quickLinks.map(({ to, Icon, label }) => (
              <Link key={to} to={to} className="quick-link">
                <span className="quick-link-icon"><Icon size={20} weight="duotone" aria-hidden="true" /></span>
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
