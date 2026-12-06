import { useState, useEffect, useRef, useCallback } from 'react'
import { CalendarCheck, CaretLeft, CaretRight, Clock, Heart, ShoppingCartSimple, Star, Users } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../context/PreferencesContext'
import './GamesCarousel.css'

export interface GameItem {
  id?: number
  /** متوسط التقييم إذا موجود، مثال "4.5" */
  rating?: string
  available?: boolean
  icon: string
  image?: string
  title: string
  tag: string
  players: string
  time: string
  age: string
  buy: string
  rent: string
  desc: string
}

interface Props {
  items: GameItem[]
  autoplayDelay?: number
  onRent?: (item: GameItem) => void
  onBuy?: (item: GameItem) => void
  isFavorite?: (item: GameItem) => boolean
  onToggleFavorite?: (item: GameItem) => void
}

export default function GamesCarousel({ items, autoplayDelay = 4000, onRent, onBuy, isFavorite, onToggleFavorite }: Props) {
  const { t } = usePreferences()
  const [active, setActive] = useState(0)
  const [localFavs, setFavs] = useState<Set<number>>(new Set())
  const favs = {
    has: (i: number) => (isFavorite ? isFavorite(items[i]) : localFavs.has(i)),
  }
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const count = items.length

  const goTo = useCallback(
    (index: number) => setActive(((index % count) + count) % count),
    [count],
  )

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => goTo(active + 1), autoplayDelay)
  }, [active, autoplayDelay, goTo])

  useEffect(() => {
    resetTimer()
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [resetTimer])

  function getSlot(i: number): number {
    let diff = i - active
    if (diff > Math.floor(count / 2)) diff -= count
    if (diff < -Math.floor(count / 2)) diff += count
    return diff
  }

  function toggleFav(i: number, e: React.MouseEvent) {
    e.stopPropagation()
    if (onToggleFavorite) return onToggleFavorite(items[i])
    setFavs(prev => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  return (
    <div className="gc-root">
      <div className="gc-stage">
        {items.map((item, i) => {
          const slot = getSlot(i)
          const abs = Math.abs(slot)
          if (abs > 2) return null

          const isActive = slot === 0
          const side = slot < 0 ? 'left' : slot > 0 ? 'right' : 'center'

          return (
            <article
              key={item.title}
              className={`gc-card gc-card--${side} gc-card--depth${abs}`}
              aria-hidden={!isActive}
              onClick={() => !isActive && goTo(i)}
            >
              {/* ── Art area ── */}
              <div className="gc-art">
                <span className="gc-available"><i />{item.available === false ? t('غير متاحة', 'Unavailable') : t('متاحة', 'Available')}</span>
                <button
                  className={`gc-fav${favs.has(i) ? ' gc-fav--active' : ''}`}
                  aria-label={favs.has(i) ? t(`إزالة ${item.title} من المفضلة`, `Remove ${item.title} from favorites`) : t(`إضافة ${item.title} للمفضلة`, `Add ${item.title} to favorites`)}
                  aria-pressed={favs.has(i)}
                  onClick={(e) => toggleFav(i, e)}
                >
                  <Heart size={16} weight={favs.has(i) ? 'fill' : 'bold'} />
                </button>
                {/* صورة الكرت النشط بتفتح صفحة اللعبة (الكروت الجانبية بتنقل الكاروسيل بس) */}
                {item.id && isActive ? (
                  <Link to={`/games/${item.id}`} className="gc-art-link" aria-label={t(`تفاصيل ${item.title}`, `${item.title} details`)} tabIndex={-1}>
                    {item.image ? <img width={400} height={300} src={item.image} className="gc-art-img" alt="" /> : <span className="gc-emoji">{item.icon}</span>}
                  </Link>
                ) : item.image ? (
                  <img width={400} height={300} src={item.image} className="gc-art-img" alt={item.title} />
                ) : (
                  <span className="gc-emoji">{item.icon}</span>
                )}
                {item.rating && <span className="gc-rating"><Star size={12} weight="fill" />{item.rating}</span>}
              </div>

              {/* ── Content ── */}
              <div className="gc-content">
                <small className="gc-tag">{item.tag}</small>
                <h3>{item.id && isActive ? <Link to={`/games/${item.id}`}>{item.title}</Link> : item.title}</h3>
                <p>{item.desc}</p>

                <div className="gc-meta">
                  <span><Users size={13} />{item.players}</span>
                  <span><Clock size={13} />{item.time}</span>
                </div>

                <div className="gc-price">
                  <div>
                    <small>{t('استئجار من', 'Rent from')}</small>
                    <b>{item.rent}</b>
                  </div>
                  <div>
                    <small>{t('شراء', 'Buy')}</small>
                    <b>{item.buy}</b>
                  </div>
                </div>

                <div className="gc-actions">
                  <button
                    className="gc-btn-primary"
                    disabled={item.available === false}
                    onClick={(e) => { e.stopPropagation(); onRent?.(item) }}
                  >
                    <CalendarCheck size={14} />{t('استأجر', 'Rent')}
                  </button>
                  <button
                    className="gc-btn-secondary"
                    disabled={item.available === false}
                    onClick={(e) => { e.stopPropagation(); onBuy?.(item) }}
                  >
                    <ShoppingCartSimple size={14} />{t('اشتري', 'Buy')}
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {/* ── Controls: arrow · dots · arrow ── */}
      <div className="gc-controls">
        <button className="gc-arrow" onClick={() => goTo(active - 1)} aria-label={t('اللعبة السابقة', 'Previous game')}>
          <CaretRight size={18} className="dir-flip" />
        </button>

        <div className="gc-dots" role="tablist">
          {items.map((item, i) => (
            <button
              key={item.title}
              className={`gc-dot${i === active ? ' gc-dot--active' : ''}`}
              onClick={() => goTo(i)}
              role="tab"
              aria-selected={i === active}
              aria-label={t(`لعبة ${i + 1}`, `Game ${i + 1}`)}
            />
          ))}
        </div>

        <button className="gc-arrow" onClick={() => goTo(active + 1)} aria-label={t('اللعبة التالية', 'Next game')}>
          <CaretLeft size={18} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}
