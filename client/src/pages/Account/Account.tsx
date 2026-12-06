import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarCheck, Crown, Heart, MapPin, Package, PencilSimple, Plus, ShieldCheck, SignOut, Ticket, Trash, UserCircle } from '@phosphor-icons/react'
import { ErrorState, StatusBadge } from '../../components/ui/ui'
import { ListSkeleton } from '../../components/ui/Skeleton'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { errorMessage } from '../../lib/api'
import { addressesApi } from '../../lib/endpoints'
import type { AddressInput } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import AddressForm, { formatAddress } from './AddressForm'
import { AccountFavorites, AccountOrders, AccountSubscriptions, AccountCoupons, AccountBookings } from './AccountSections'
import { useCart } from '../../context/CartContext'
import './Account.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'

export default function Account() {
  const { t } = usePreferences()
  usePageMeta(t('حسابي', 'My account'), undefined, { noindex: true })
  const { user, isAdmin, logout } = useAuth()
  const { notify } = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const addresses = useAsync((signal) => (isAdmin ? Promise.resolve([]) : addressesApi.list(signal)), [isAdmin])
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const { favorites } = useCart()

  const [params, setParams] = useSearchParams()
  const TABS = ['profile', 'orders', 'bookings', 'subscriptions', 'coupons', 'favorites'] as const
  type Tab = (typeof TABS)[number]
  const tabParam = params.get('tab') as Tab | null
  const tab: Tab = !isAdmin && tabParam && TABS.includes(tabParam) ? tabParam : 'profile'
  const goTab = (next: Tab) => setParams(next === 'profile' ? {} : { tab: next }, { replace: true })

  if (!user) return null

  async function handleLogout() {
    await logout()
    notify(t('تم تسجيل الخروج. نشوفك عن قريب!', 'Logged out. See you soon!'))
    navigate('/', { replace: true })
  }

  async function create(input: AddressInput) {
    try { await addressesApi.create(input) } catch (err) { throw new Error(errorMessage(err)) }
    notify(t('تمت إضافة العنوان.', 'Address added.'))
    setAdding(false)
    addresses.reload()
  }

  async function update(id: number, input: AddressInput) {
    try { await addressesApi.update(id, input) } catch (err) { throw new Error(errorMessage(err)) }
    notify(t('تم تحديث العنوان.', 'Address updated.'))
    setEditingId(null)
    addresses.reload()
  }

  async function remove(id: number) {
    const ok = await confirm({
      title: t('حذف العنوان؟', 'Delete address?'),
      message: t('رح ينحذف هالعنوان من عناوينك المحفوظة، وما فيك ترجعه.', "This address will be removed from your saved addresses. This can't be undone."),
      confirmLabel: t('حذف', 'Delete'),
      tone: 'danger',
    })
    if (!ok) return
    try {
      await addressesApi.remove(id)
      notify(t('تم حذف العنوان.', 'Address deleted.'), 'removed')
      addresses.reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  const navItems: [Tab, ReactNode, string, number][] = [
    ['profile',       <UserCircle    size={18} weight="duotone" />, t('المعلومات الشخصية', 'Profile'),       0],
    ['orders',        <Package       size={18} weight="duotone" />, t('طلباتي',             'My orders'),     0],
    ['bookings',      <CalendarCheck size={18} weight="duotone" />, t('حجوزاتي',            'My bookings'),   0],
    ['subscriptions', <Crown         size={18} weight="duotone" />, t('اشتراكاتي',          'Subscriptions'), 0],
    ['coupons',       <Ticket        size={18} weight="duotone" />, t('كوبوناتي',           'My coupons'),    0],
    ['favorites',     <Heart         size={18} weight="duotone" />, t('المفضلة',            'Favorites'),     favorites.length],
  ]

  return (
    <div className="acc-layout container">

      {/* ── Sidebar ── */}
      <aside className="acc-sidebar">

        <div className="acc-user-card">
          <span className="acc-avatar" aria-hidden="true">
            {user.name.trim().charAt(0)}
          </span>
          <div className="acc-user-info">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
        </div>

        {!isAdmin && (
          <nav className="acc-nav" aria-label={t('أقسام حسابي', 'Account sections')}>
            {navItems.map(([key, icon, label, count]) => (
              <button
                key={key}
                type="button"
                className={`acc-nav-item ${tab === key ? 'is-active' : ''}`}
                aria-current={tab === key ? 'page' : undefined}
                onClick={() => goTab(key)}
              >
                <span className="acc-nav-icon">{icon}</span>
                <span className="acc-nav-label">{label}</span>
                {count > 0 && <span className="acc-nav-badge">{count}</span>}
              </button>
            ))}
          </nav>
        )}

        {isAdmin && (
          <nav className="acc-nav" aria-label="Admin">
            <Link className="acc-nav-item" to="/admin">
              <ShieldCheck size={18} weight="duotone" />
              <span className="acc-nav-label">{t('لوحة التحكم', 'Dashboard')}</span>
            </Link>
            <Link className="acc-nav-item" to="/admin/games">
              <Package size={18} weight="duotone" />
              <span className="acc-nav-label">{t('إدارة الألعاب', 'Manage games')}</span>
            </Link>
            <Link className="acc-nav-item" to="/admin/orders">
              <MapPin size={18} weight="duotone" />
              <span className="acc-nav-label">{t('إدارة الطلبات', 'Manage orders')}</span>
            </Link>
          </nav>
        )}

        <button type="button" className="acc-logout" onClick={handleLogout}>
          <SignOut size={16} />
          {t('تسجيل الخروج', 'Log out')}
        </button>
      </aside>

      {/* ── المحتوى ── */}
      <main className="acc-main">
        <h1 className="sr-only">{t('حسابي', 'My account')}</h1>

        {/* المعلومات الشخصية */}
        {tab === 'profile' && (
          <>
            <section className="ui-card">
              <h2>{t('المعلومات الشخصية', 'Personal info')}</h2>
              <dl className="ui-dl">
                <dt>{t('الاسم', 'Name')}</dt>
                <dd>{user.name}</dd>
                <dt>{t('الإيميل', 'Email')}</dt>
                <dd dir="ltr" style={{ textAlign: 'end' }}>{user.email}</dd>
                <dt>{t('الموبايل', 'Mobile')}</dt>
                <dd dir="ltr" style={{ textAlign: 'end' }}>{user.phone}</dd>
                <dt>{t('نوع الحساب', 'Account type')}</dt>
                <dd>
                  {isAdmin
                    ? <StatusBadge tone="gold">{t('مسؤول', 'Admin')}</StatusBadge>
                    : <StatusBadge tone="info">{t('زبون', 'Customer')}</StatusBadge>}
                </dd>
              </dl>
            </section>

            {/* عناويني: للزبائن بس، الأدمن ما بيطلب */}
            {!isAdmin && (
            <section className="ui-card" aria-labelledby="acc-addresses">
              <div className="acc-head">
                <h2 id="acc-addresses">
                  <MapPin size={17} /> {t('عناويني', 'My addresses')}
                </h2>
                {!adding && (
                  <button type="button" className="ui-btn ui-btn--sm" onClick={() => setAdding(true)}>
                    <Plus size={14} /> {t('عنوان جديد', 'New address')}
                  </button>
                )}
              </div>

              {adding && (
                <div className="acc-box">
                  <AddressForm
                    submitLabel={t('حفظ العنوان', 'Save address')}
                    onSubmit={create}
                    onCancel={() => setAdding(false)}
                  />
                </div>
              )}

              {addresses.loading && !addresses.data ? (
                <ListSkeleton rows={2} />
              ) : addresses.error ? (
                <ErrorState error={addresses.error} onRetry={addresses.reload} />
              ) : addresses.data?.length === 0 && !adding ? (
                <p className="ui-note">
                  {t('ما في عناوين محفوظة. ضيف عنوان لتختاره بسرعة وقت الطلب.', 'No saved addresses yet. Add one to pick it quickly when you order.')}
                </p>
              ) : (
                <ul className="acc-list">
                  {addresses.data?.map((a) => (
                    <li key={a.id} className="acc-box">
                      {editingId === a.id ? (
                        <AddressForm
                          initial={a}
                          submitLabel={t('حفظ التعديل', 'Save changes')}
                          onSubmit={(input) => update(a.id, input)}
                          onCancel={() => setEditingId(null)}
                        />
                      ) : (
                        <div className="acc-address">
                          <div>
                            <b>{a.city}</b>
                            <p>{formatAddress({ ...a, city: '' })}</p>
                          </div>
                          <div className="acc-address-actions">
                            <button
                              type="button"
                              className="ui-btn ui-btn--ghost ui-btn--sm"
                              onClick={() => setEditingId(a.id)}
                              aria-label={t('تعديل العنوان', 'Edit address')}
                            >
                              <PencilSimple size={14} />
                            </button>
                            <button
                              type="button"
                              className="ui-btn ui-btn--danger ui-btn--sm"
                              onClick={() => remove(a.id)}
                              aria-label={t('حذف العنوان', 'Delete address')}
                            >
                              <Trash size={14} />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            )}
          </>
        )}

        {tab === 'orders'        && <AccountOrders />}
        {tab === 'bookings'      && <AccountBookings />}
        {tab === 'coupons'       && <AccountCoupons />}
        {tab === 'favorites'     && <AccountFavorites />}
        {tab === 'subscriptions' && <AccountSubscriptions />}

      </main>
    </div>
  )
}
