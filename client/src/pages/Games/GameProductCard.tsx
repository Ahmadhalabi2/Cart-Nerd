import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Clock, Heart, ShoppingCartSimple, Star, Users } from '@phosphor-icons/react'

import { availability, durationLabel, formatPrice, gameImage, LEVEL_LABEL, playersLabel } from '../../lib/format'
import type { GameListItem, TopRatedGame } from '../../lib/types'
import type { OrderType } from '../../lib/types'
import { useShopActions } from '../../lib/useShopActions'
import { usePreferences } from '../../context/PreferencesContext'
import AddToCartPopup from '../../components/AddToCartPopup/AddToCartPopup'
import './Games.css'

interface Props {
  game: GameListItem
  categoryName?: string
  rating?: TopRatedGame
  badge?: ReactNode
  extra?: ReactNode
  className?: string
}

export default function GameProductCard({ game, categoryName, rating, badge, extra, className = '' }: Props) {
  const { isFavorite, toggleFavoriteWithToast } = useShopActions()
  const { t } = usePreferences()
  const fav = isFavorite(game.id)
  const state = availability(game)

  const [popup, setPopup] = useState<OrderType | null>(null)

  return (
    <>
      <article className={`game-product-card ${className}`}>
        <div className="game-product-image">
          <img src={gameImage(game.primary_image_url)} alt={game.name} width={400} height={300} loading="lazy" decoding="async" />

          <span className={`game-product-tag ${state.available ? '' : 'is-unavailable'}`}>{state.label}</span>

          <button
            className={`game-favorite ${fav ? 'is-favorite' : ''}`}
            onClick={() => toggleFavoriteWithToast(game.id, game.name)}
            aria-label={
              fav
                ? t(`إزالة ${game.name} من المفضلة`, `Remove ${game.name} from favorites`)
                : t(`إضافة ${game.name} للمفضلة`, `Add ${game.name} to favorites`)
            }
            aria-pressed={fav}
          >
            <Heart size={14} weight={fav ? 'fill' : 'bold'} />
          </button>

          {rating && (
            <span className="game-rating" title={t(`${rating.rating_count} تقييم`, `${rating.rating_count} ${rating.rating_count === 1 ? 'rating' : 'ratings'}`)}>
              <Star size={11} weight="fill" />
              {Number(rating.rating_avg).toFixed(1)}
            </span>
          )}

          {badge}
        </div>

        <div className="game-product-content">
          <span className="game-product-category">
            {categoryName ?? t('ألعاب', 'Games')} · {LEVEL_LABEL[game.level_game]} · +{game.min_age}
          </span>

          <h2>
            <Link to={`/games/${game.id}`} className="game-product-link">
              {game.name}
            </Link>
          </h2>

          <p className="game-product-description">{game.description}</p>

          {extra}

          <div className="game-product-meta">
            <span>
              <Users size={12} />
              {playersLabel(game.min_players, game.max_players)}
            </span>
            <span>
              <Clock size={12} />
              {durationLabel(game.play_duration_minutes)}
            </span>
          </div>

          <div className="game-product-prices">
            <div>
              <small>{t('استئجار يوم', 'Rent / day')}</small>
              <b className="rent-price">{formatPrice(game.rental_price_per_day)}</b>
            </div>
            <div>
              <small>{t('شراء', 'Buy')}</small>
              <b>{formatPrice(game.purchase_price)}</b>
            </div>
          </div>

          <div className="game-product-actions">
            <button
              className="game-rent-button"
              disabled={!state.available}
              onClick={() => setPopup('RENTAL')}
            >
              <CalendarCheck size={13} />
              {t('استئجار', 'Rent')}
            </button>
            <button
              className="game-buy-button"
              disabled={!state.available}
              onClick={() => setPopup('PURCHASE')}
            >
              <ShoppingCartSimple size={13} />
              {t('اشتري', 'Buy')}
            </button>
          </div>
        </div>
      </article>

      {popup && (
        <AddToCartPopup
          game={game}
          mode={popup}
          onClose={() => setPopup(null)}
        />
      )}
    </>
  )
}
