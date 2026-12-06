import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Package } from '@phosphor-icons/react'

import { EmptyState, ErrorState, Pagination } from '../../components/ui/ui'
import { GameGridSkeleton, TableSkeleton } from '../../components/ui/Skeleton'
import { usePreferences } from '../../context/PreferencesContext'
import { useCart } from '../../context/CartContext'
import { ordersApi } from '../../lib/endpoints'
import type { OrderQuery } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { loadCatalog } from '../Games/Games'
import GameProductCard from '../Games/GameProductCard'
import OrdersTable, { OrderFilters } from '../Orders/OrdersTable'


/* ═══════════════ طلباتي ═══════════════ */
export function AccountOrders() {
  const { t } = usePreferences()
  const [query, setQuery] = useState<OrderQuery>({ page: 1, limit: 8 })
  const { data, error, loading, reload } = useAsync((signal) => ordersApi.list(query, signal), [query])

  return (
    <section className="ui-card" aria-labelledby="acc-orders">
      <div className="acc-head">
        <h2 id="acc-orders">
          <Package size={17} aria-hidden="true" /> {t('طلباتي', 'My orders')}
        </h2>
      </div>
      <OrderFilters query={query} onChange={setQuery} />
      {loading && !data ? (
        <TableSkeleton rows={4} cols={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<Package size={28} />}
          title={t('ما في طلبات', 'No orders')}
          text={
            query.status || query.order_type
              ? t('ما في طلبات بهالفلاتر.', 'No orders match these filters.')
              : t('لسا ما عملت أي طلب.', "You haven't placed any orders yet.")
          }
          action={
            <Link className="ui-btn" to="/games">
              {t('تصفّح الألعاب', 'Browse games')}
            </Link>
          }
        />
      ) : (
        <>
          <OrdersTable orders={data.items} basePath="/orders" />
          <Pagination page={data.page} total={data.total} limit={data.limit} onChange={(page) => setQuery((q) => ({ ...q, page }))} />
        </>
      )}
    </section>
  )
}

/* ═══════════════ مفضلاتي ═══════════════ */
export function AccountFavorites() {
  const { t } = usePreferences()
  const { favorites } = useCart()
  const catalog = useAsync(() => loadCatalog(), [])

  const catName = useMemo(() => new Map(catalog.data?.categories.map((c) => [c.id, c.name]) ?? []), [catalog.data])
  // بترتيب الإضافة (الأحدث أولاً)، وبنتجاهل أي لعبة انحذفت من المكتبة
  const games = useMemo(() => {
    const byId = new Map(catalog.data?.games.map((g) => [g.id, g]) ?? [])
    return [...favorites].reverse().map((id) => byId.get(id)).filter((g): g is NonNullable<typeof g> => !!g)
  }, [favorites, catalog.data])

  return (
    <section aria-labelledby="acc-favs">
      <div className="acc-head acc-head--bare">
        <h2 id="acc-favs">
          <Heart size={17} weight="fill" aria-hidden="true" /> {t('مفضلاتي', 'My favorites')}
          {favorites.length > 0 && <span className="acc-count">{favorites.length}</span>}
        </h2>
        {games.length > 0 && (
          <Link className="ui-btn ui-btn--ghost ui-btn--sm" to="/games">
            {t('تصفّح المزيد', 'Browse more')}
          </Link>
        )}
      </div>

      {favorites.length === 0 ? (
        <div className="ui-card">
          <EmptyState
            icon={<Heart size={28} />}
            title={t('ما في ألعاب بالمفضلة', 'No favorites yet')}
            text={t('اكبس ♡ على أي لعبة لتلاقيها هون بسرعة.', 'Tap ♡ on any game to keep it here.')}
            action={
              <Link className="ui-btn" to="/games">
                {t('تصفّح الألعاب', 'Browse games')}
              </Link>
            }
          />
        </div>
      ) : catalog.loading && !catalog.data ? (
        <GameGridSkeleton count={Math.min(favorites.length, 4)} />
      ) : catalog.error ? (
        <ErrorState error={catalog.error} onRetry={catalog.reload} />
      ) : (
        <div className="acc-fav-grid">
          {games.map((g) => (
            <GameProductCard key={g.id} game={g} categoryName={catName.get(g.category_id)} rating={catalog.data?.ratings.get(g.id)} />
          ))}
        </div>
      )}
      <p className="acc-footnote">
        {t('المفضلة محفوظة على هالجهاز.', 'Favorites are saved on this device.')}
      </p>
    </section>
  )
}

export { AccountSubscriptions } from './AccountSubscriptions'
export { AccountCoupons } from './AccountCoupons'
export { AccountBookings } from './AccountBookings'
