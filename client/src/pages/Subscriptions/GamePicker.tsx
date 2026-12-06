import type { ReactNode } from 'react'
import { Clock, Heart, Info, Star, UsersThree } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../context/PreferencesContext'
import { useAuth } from '../../context/AuthContext'
import { errorMessage } from '../../lib/api'
import { formatPrice, playersLabel } from '../../lib/format'
import type { SubscriptionCatalog, SubscriptionCatalogGame } from '../../lib/types'

export interface StaticGame {
  id: number
  name: string
  category: string
  description: string
  purchase_price: string
  rental_price_per_day: string
  min_players: number
  max_players: number
  play_duration_minutes: number
  tier: 'A' | 'B' | 'C'
  rating: number
}

export const TIER_COLORS: Record<'A' | 'B' | 'C', string> = {
  A: '#F3BA5A',
  B: '#C27D93',
  C: '#4E498E',
}
/** لون الكتابة فوق لون الفئة: غامق على الذهبي (A) حتى يبين بالوضعين */
export const TIER_TEXT: Record<'A' | 'B' | 'C', string> = {
  A: '#15132A',
  B: '#FFFFFF',
  C: '#FFFFFF',
}

/* ── خطوة ١: اختيار الألعاب ── */
export function StepGames({
  plan, selectedGames, catalog, catalogLoading, catalogError, onRetry, onToggle, footer,
}: {
  plan: { gamesPerWeek: number; maxC: number }
  selectedGames: Record<'A' | 'B' | 'C', number[]>
  catalog: SubscriptionCatalog | null
  catalogLoading: boolean
  /** خطأ تحميل الكتالوج (لو في) وزر إعادة المحاولة */
  catalogError?: unknown
  onRetry?: () => void
  onToggle: (tier: 'A' | 'B' | 'C', id: number) => void
  /** أزرار آخر الخطوة (رجوع / التالي) */
  footer: ReactNode
}) {
  const { t } = usePreferences()
  const { user } = useAuth()
  const totalSelected = Object.values(selectedGames).flat().length
  const totalRequired = plan.gamesPerWeek
  /* فئة C بتختفي إذا الباقة ما فيها ولا لعبة C */
  const tiers = (['A', 'B', 'C'] as const).filter((tier) => tier !== 'C' || plan.maxC > 0)
  const weekFull = totalSelected >= totalRequired

  return (
    <div className="subs-step1">
      {/* شريط الفئات */}
      <div className="subs-tier-bar">
        {tiers.map((tier) => {
          const chosen = selectedGames[tier].length
          /* A وB: حتى عدد ألعاب الأسبوع، C: حتى حدها بالباقة */
          const limit = tier === 'C' ? plan.maxC : totalRequired
          return (
            <div key={tier} className="subs-tier-bar-item">
              <span className="subs-tier-badge" style={{ background: TIER_COLORS[tier], color: TIER_TEXT[tier] }}>{t('الفئة', 'Tier')} {tier}</span>
              <span className="subs-tier-bar-count" dir="ltr">
                {chosen} / {limit}
              </span>
            </div>
          )
        })}
      </div>
      <p className="subs-loading-note" style={{ textAlign: 'center' }}>
        <Info size={14} />{' '}
        {plan.maxC > 0
          ? t(`اختار ${totalRequired} ${totalRequired === 1 ? 'لعبة' : 'ألعاب'} من أي فئة، ومنهن حتى ${plan.maxC} من فئة C.`, `Pick ${totalRequired} game${totalRequired === 1 ? '' : 's'} from any tier, with up to ${plan.maxC} from tier C.`)
          : t(`اختار ${totalRequired} ${totalRequired === 1 ? 'لعبة' : 'ألعاب'} من فئة A أو B، كيف ما بدك.`, `Pick ${totalRequired} game${totalRequired === 1 ? '' : 's'} from tier A or B, any mix you like.`)}
      </p>

      {catalogLoading && !catalog && (
        <p className="subs-loading-note" style={{ textAlign: 'center', padding: '2rem 0' }}>
          <Info size={14} /> {t('جارٍ تحميل الألعاب…', 'Loading games…')}
        </p>
      )}

      {/* الكتالوج بدو تسجيل دخول: للزائر زر دخول، ولمسجّل الدخول رسالة الخطأ الحقيقية وزر إعادة المحاولة */}
      {!catalogLoading && !catalog && !user && (
        <div className="subs-catalog-gate">
          <p>{t('سجّل دخول لتشوف الألعاب المتاحة لاشتراكك وتختار منها.', 'Log in to see the games available for your subscription.')}</p>
          <Link className="subs-btn-primary" to={`/login?next=${encodeURIComponent(window.location.pathname)}`}>
            {t('تسجيل الدخول', 'Log in')}
          </Link>
        </div>
      )}
      {!catalogLoading && !catalog && user && (
        <div className="subs-catalog-gate">
          <p>
            {catalogError
              ? t('ما قدرنا نحمّل الألعاب: ', "Couldn't load the games: ") + errorMessage(catalogError)
              : t('ما قدرنا نحمّل الألعاب.', "Couldn't load the games.")}
          </p>
          {onRetry && (
            <button type="button" className="subs-btn-primary" onClick={onRetry}>
              {t('إعادة المحاولة', 'Try again')}
            </button>
          )}
        </div>
      )}

      {/* قسم كل فئة */}
      {catalog && tiers.map((tier) => {
        /* الألعاب الحقيقية بس؛ بلا كتالوج ما منعرض شي */
        const games: SubscriptionCatalogGame[] = catalog ? catalog[tier] : []
        const chosen = selectedGames[tier].length
        return (
          <div key={tier} className="subs-tier-section">
            <div className="subs-tier-section-header">
              <h3 className="subs-tier-section-title">
                <span className="subs-tier-badge" style={{ background: TIER_COLORS[tier], color: TIER_TEXT[tier] }}>{t('الفئة', 'Tier')} {tier}</span>
                {t(`ألعاب الفئة ${tier}`, `Tier ${tier} games`)}
              </h3>
              <span className="subs-tier-section-count">{t(`المتاح: ${games.length}`, `Available: ${games.length}`)}</span>
            </div>
            <div className="subs-games-grid">
              {games.map((game) => {
                const isSelected = selectedGames[tier].includes(game.id)
                const isFull = !isSelected && (weekFull || (tier === 'C' && chosen >= plan.maxC))
                /* نبني StaticGame-compatible object من كلا النوعين */
                const card: StaticGame = 'subscription_tier' in game
                  ? {
                      id: game.id,
                      name: game.name,
                      category: game.subscription_tier,
                      description: '',
                      purchase_price: '0',
                      rental_price_per_day: game.rental_price_per_day,
                      min_players: game.min_players,
                      max_players: game.max_players,
                      play_duration_minutes: game.play_duration_minutes,
                      tier: game.subscription_tier,
                      rating: 0,
                      primary_image_url: game.primary_image_url,
                    } as StaticGame & { primary_image_url?: string | null }
                  : game as StaticGame
                return (
                  <GameCard
                    key={game.id}
                    game={card}
                    isSelected={isSelected}
                    isDisabled={isFull}
                    onToggle={() => onToggle(tier, game.id)}
                  />
                )
              })}
            </div>
          </div>
        )
      })}

      <div className="subs-step1-footer">{footer}</div>
    </div>
  )
}

/* ── بطاقة اللعبة ── */
function GameCard({ game, isSelected, isDisabled, onToggle }: {
  game: StaticGame & { primary_image_url?: string | null }
  isSelected: boolean; isDisabled: boolean; onToggle: () => void
}) {
  const { t } = usePreferences()

  return (
    <div className={`sg-card${isSelected ? ' selected' : ''}${isDisabled ? ' disabled' : ''}`} onClick={() => !isDisabled && onToggle()}>
      {/* صورة */}
      <div className="sg-img-wrap">
        {game.primary_image_url
          ? <img width={400} height={300} src={game.primary_image_url} alt={game.name} loading="lazy" />
          : null}
        <span className="sg-available">{t('متاحة', 'Available')}</span>
        {game.rating > 0 && <span className="sg-rating"><Star size={11} weight="fill" /> {game.rating}</span>}
        <button
          type="button"
          className={`sg-fav${isSelected ? ' on' : ''}`}
          onClick={(e) => { e.stopPropagation(); !isDisabled && onToggle() }}
          aria-label={isSelected ? t('إلغاء الاختيار', 'Deselect') : t('اختيار', 'Select')}
        >
          <Heart size={14} weight={isSelected ? 'fill' : 'regular'} />
        </button>
      </div>

      {/* محتوى */}
      <div className="sg-body">
        <span className="sg-category">{game.category}</span>
        <h4 className="sg-name">{game.name}</h4>
        {game.description && <p className="sg-desc">{game.description}</p>}

        <div className="sg-meta">
          <span><UsersThree size={12} /> {playersLabel(game.min_players, game.max_players)}</span>
          <span><Clock size={12} /> {game.play_duration_minutes} {t('دقيقة', 'min')}</span>
        </div>

        <div className="sg-prices">
          <div className="sg-price-item">
            <span className="sg-price-label">{t('استئجار من', 'Rent from')}</span>
            <span className="sg-price-val sg-price-rent">{formatPrice(game.rental_price_per_day)}{t('/يوم', '/day')}</span>
          </div>
        </div>

        <button
          type="button"
          className={`sg-select-btn${isSelected ? ' selected' : ''}`}
          onClick={(e) => { e.stopPropagation(); !isDisabled && onToggle() }}
          disabled={isDisabled}
        >
          {isSelected ? t('✓ تم الاختيار', '✓ Selected') : t('+ اختيار اللعبة', '+ Select game')}
        </button>
      </div>
    </div>
  )
}

