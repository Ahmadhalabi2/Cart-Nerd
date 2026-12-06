import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Heart } from '@phosphor-icons/react'
import { EmptyState, ErrorState, PageShell } from '../../components/ui/ui'
import { GameGridSkeleton } from '../../components/ui/Skeleton'
import GameProductCard from '../Games/GameProductCard'
import { useCart } from '../../context/CartContext'
import { useAuth } from '../../context/AuthContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import { loadCatalog } from '../Games/Games'
import './Favorites.css'

export default function Favorites() {
  const { t } = usePreferences()
  usePageMeta(t('المفضلة', 'Favorites'))

  const { user } = useAuth()
  const { favorites } = useCart()
  const catalog = useAsync(() => loadCatalog(), [])

  const games = useMemo(() => {
    const games = catalog.data?.games
    if (!games) return []
    return favorites
      .map((id) => games.find((g) => g.id === id))
      .filter(Boolean) as typeof games
  }, [favorites, catalog.data])

  const catName = useMemo(() => {
    const map = new Map<number, string>()
    catalog.data?.categories.forEach((c) => map.set(c.id, c.name))
    return map
  }, [catalog.data])

  return (
    <PageShell
      eyebrow={t('قائمتك', 'Your list')}
      title={t('المفضلة', 'Favorites')}
      subtitle={t('الألعاب اللي حفظتها', 'Games you saved')}
    >
      {catalog.loading && !catalog.data ? (
        <GameGridSkeleton count={Math.min(favorites.length || 4, 6)} />
      ) : catalog.error ? (
        <ErrorState error={catalog.error} onRetry={catalog.reload} />
      ) : favorites.length === 0 ? (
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
      ) : (
        <div className="fav-grid">
          {games.map((g) => (
            <GameProductCard
              key={g.id}
              game={g}
              categoryName={catName.get(g.category_id)}
              rating={catalog.data?.ratings.get(g.id)}
            />
          ))}
        </div>
      )}

      {favorites.length > 0 && (
        <p className="fav-footnote">
          {user?.role === 'CUSTOMER'
            ? t('المفضلة محفوظة بحسابك وبتلاقيها من أي جهاز.', 'Favorites are saved to your account and follow you across devices.')
            : user
              ? t('حسابات الإدارة بتحفظ المفضلة محلياً على الجهاز.', 'Admin accounts keep favorites locally on this device.')
              : t('سجّل دخول لحتى تنحفظ المفضلة بحسابك وتتبعك بكل الأجهزة.', 'Log in so your favorites are saved to your account across devices.')}
        </p>
      )}
    </PageShell>
  )
}
