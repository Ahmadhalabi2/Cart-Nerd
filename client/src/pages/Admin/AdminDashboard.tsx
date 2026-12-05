import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../context/PreferencesContext'
import { adminStatisticsApi } from '../../lib/endpoints'
import { usePageMeta } from '../../lib/usePageMeta'
import { 
  ChartLine, Package, ShoppingCart, TrendUp, Users, 
  CurrencyCircleDollar, GameController, Trophy, WarningCircle, ArrowRight,
  CreditCard, Shapes, Storefront 
} from '@phosphor-icons/react'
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

export default function AdminDashboard() {
  const { t } = usePreferences()
  usePageMeta(
    t('لوحة المعلومات', 'Dashboard'),
    t('إحصائيات ومعلومات المتجر', 'Store statistics and information')
  )

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<DashboardStats>({})

  useEffect(() => {
    loadDashboard()
  }, [])

  const loadDashboard = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await adminStatisticsApi.dashboard()
      setStats(data as DashboardStats)
    } catch (err: any) {
      setError(err.message || t('فشل تحميل البيانات', 'Failed to load data'))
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
      color: 'purple',
      link: '/admin/orders',
    },
    {
      icon: <CurrencyCircleDollar weight="duotone" />,
      label: t('الإيرادات', 'Revenue'),
      value: `${(stats.total_revenue || 0).toLocaleString()} ل.س`,
      color: 'gold',
    },
    {
      icon: <Users weight="duotone" />,
      label: t('العملاء', 'Customers'),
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

  return (
    <div className="admin-dashboard">
      <header className="dashboard-header">
        <div>
          <h1>{t('لوحة المعلومات', 'Dashboard')}</h1>
          <p className="dashboard-subtitle">
            {t('نظرة عامة على أداء المتجر', 'Overview of store performance')}
          </p>
        </div>
      </header>

      {/* بطاقات الإحصائيات */}
      <div className="stat-cards">
        {statCards.map((card, i) => (
          <div key={i} className={`stat-card stat-card--${card.color}`}>
            <div className="stat-card-icon">{card.icon}</div>
            <div className="stat-card-content">
              <span className="stat-card-label">{card.label}</span>
              <span className="stat-card-value">{card.value}</span>
            </div>
            {card.link && (
              <Link to={card.link} className="stat-card-link">
                <ArrowRight size={16} className="dir-flip" />
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* التنبيهات */}
      {activeAlerts.length > 0 && (
        <div className="dashboard-alerts">
          <h2>{t('التنبيهات', 'Alerts')}</h2>
          <div className="alerts-list">
            {activeAlerts.map((alert, i) => (
              <Link key={i} to={alert.link} className={`alert-card alert-card--${alert.color}`}>
                <div className="alert-icon">{alert.icon}</div>
                <span className="alert-text">{alert.text}</span>
                <ArrowRight size={16} className="dir-flip" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* روابط سريعة */}
      <div className="quick-links">
        <h2>{t('روابط سريعة', 'Quick Links')}</h2>
        <div className="quick-links-grid">
          <Link to="/admin/games" className="quick-link">
            <GameController size={24} weight="duotone" />
            <span>{t('إدارة الألعاب', 'Manage Games')}</span>
          </Link>
          <Link to="/admin/orders" className="quick-link">
            <ShoppingCart size={24} weight="duotone" />
            <span>{t('الطلبات', 'Orders')}</span>
          </Link>
          <Link to="/admin/cafes" className="quick-link">
            <Trophy size={24} weight="duotone" />
            <span>{t('المقاهي', 'Cafes')}</span>
          </Link>
          <Link to="/admin/cafe-applications" className="quick-link">
            <TrendUp size={24} weight="duotone" />
            <span>{t('طلبات المقاهي', 'Cafe Applications')}</span>
          </Link>
          <Link to="/admin/subscriptions" className="quick-link">
            <CreditCard size={24} weight="duotone" />
            <span>{t('الاشتراكات', 'Subscriptions')}</span>
          </Link>
          <Link to="/admin/categories" className="quick-link">
            <Shapes size={24} weight="duotone" />
            <span>{t('التصنيفات', 'Categories')}</span>
          </Link>
          <Link to="/" className="quick-link">
            <Storefront size={24} weight="duotone" />
            <span>{t('عرض الموقع', 'View site')}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
