import { useState, useEffect, useRef, useCallback } from 'react'
import { CaretLeft, CaretRight, Clock, Coffee, MapPin } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../context/PreferencesContext'
import './CafesCarousel.css'

export interface CafeItem {
  id: number
  name: string
  description: string
  address: string
  hours: string
  primary_image_url?: string
  rating?: string
  rating_count?: number
}

interface Props {
  items: CafeItem[]
  autoplayDelay?: number
}

export default function CafesCarousel({ items, autoplayDelay = 4500 }: Props) {
  const { t } = usePreferences()
  const [active, setActive] = useState(0)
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

  return (
    <div className="cc-root">
      <div className="cc-stage">
        {items.map((cafe, i) => {
          const slot = getSlot(i)
          const abs = Math.abs(slot)
          if (abs > 2) return null

          const isActive = slot === 0
          const side = slot < 0 ? 'left' : slot > 0 ? 'right' : 'center'

          return (
            <article
              key={cafe.id}
              className={`cc-card cc-card--${side} cc-card--depth${abs}`}
              aria-hidden={!isActive}
              onClick={() => !isActive && goTo(i)}
            >
              {/* صورة المقهى */}
              <Link 
                to={isActive ? `/cafes/${cafe.id}` : '#'} 
                className="cc-img-wrap"
                tabIndex={isActive ? 0 : -1}
                aria-hidden={!isActive}
                onClick={(e) => !isActive && e.preventDefault()}
              >
                {cafe.primary_image_url ? (
                  <img width={400} height={300} src={cafe.primary_image_url} alt={cafe.name} />
                ) : (
                  <div className="cc-img-placeholder">
                    <Coffee size={42} />
                  </div>
                )}
                
                {/* Badge التقييم: بس إذا السيرفر بعت رقم حقيقي */}
                {Number(cafe.rating) > 0 && (
                  <span className="cc-rating">
                    {cafe.rating} ★
                  </span>
                )}
              </Link>

              {/* محتوى المقهى */}
              <div className="cc-body">
                <h3 className="cc-name">
                  {isActive ? (
                    <Link to={`/cafes/${cafe.id}`}>{cafe.name}</Link>
                  ) : (
                    cafe.name
                  )}
                </h3>

                <p className="cc-desc">{cafe.description}</p>

                <ul className="cc-meta">
                  <li>
                    <Clock size={13} />
                    {cafe.hours}
                  </li>
                  <li>
                    <MapPin size={13} />
                    {cafe.address}
                  </li>
                </ul>

                {isActive && (
                  <Link to={`/cafes/${cafe.id}`} className="cc-btn">
                    {t('التفاصيل وحجز لعبة بالمقهى', 'Details & book a game')} 🎲
                  </Link>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {/* الأسهم والنقاط */}
      <div className="cc-controls">
        <button 
          className="cc-arrow" 
          onClick={() => goTo(active - 1)} 
          aria-label={t('المقهى السابق', 'Previous café')}
        >
          <CaretRight size={20} className="dir-flip" />
        </button>

        <div className="cc-dots" role="tablist">
          {items.map((cafe, i) => (
            <button
              key={cafe.id}
              className={`cc-dot${i === active ? ' cc-dot--active' : ''}`}
              onClick={() => goTo(i)}
              role="tab"
              aria-selected={i === active}
              aria-label={t(`مقهى ${i + 1}`, `Café ${i + 1}`)}
            />
          ))}
        </div>

        <button 
          className="cc-arrow" 
          onClick={() => goTo(active + 1)} 
          aria-label={t('المقهى التالي', 'Next café')}
        >
          <CaretLeft size={20} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}
