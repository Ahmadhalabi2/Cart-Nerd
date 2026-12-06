import { useEffect, useMemo, useRef, useState } from 'react'
import { Swiper, SwiperSlide } from 'swiper/react'
import type { Swiper as SwiperInstance } from 'swiper'
import { A11y, Keyboard } from 'swiper/modules'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import 'swiper/css'
import GameProductCard from './GameProductCard'
import { usePreferences } from '../../context/PreferencesContext'
import type { GameListItem, TopRatedGame } from '../../lib/types'

// عدد الألعاب بكل صفحة حسب عرض الشاشة: 3×3 عالديسكتوب، 2×3 عالتابلت والموبايل
function usePageSize() {
  const query = '(min-width: 1025px)'
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setWide(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return wide ? 9 : 6
}

interface Props {
  games: GameListItem[]
  categoryName: Map<number, string>
  ratings?: Map<number, TopRatedGame>
}

export default function GamesPager({ games, categoryName, ratings }: Props) {
  const { t, language } = usePreferences()
  const rtl = language === 'ar'
  const pageSize = usePageSize()
  const rootRef = useRef<HTMLElement>(null)
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null)
  const [page, setPage] = useState(0)

  const pages = useMemo(() => {
    const out: GameListItem[][] = []
    for (let i = 0; i < games.length; i += pageSize) out.push(games.slice(i, i + pageSize))
    return out
  }, [games, pageSize])

  // أي تغيير بالفلاتر أو حجم الصفحة برجّع لأول صفحة
  useEffect(() => {
    setPage(0)
    swiper?.slideTo(0, 0)
  }, [games, pageSize, swiper])

  // autoHeight بيقيس الارتفاع قبل ما تحمل الصور، فبتطلع البطاقات أطول وبتنقص من تحت.
  // منراقب حجم كل صفحة ومنعيد الحساب كل ما يتغير
  useEffect(() => {
    const root = rootRef.current
    if (!swiper || !root || typeof ResizeObserver === 'undefined') return
    let frame = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!swiper.destroyed) swiper.updateAutoHeight(0)
      })
    })
    root.querySelectorAll('.games-grid--paged').forEach((el) => ro.observe(el))
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [swiper, pages])

  const goTo = (index: number) => swiper?.slideTo(index)

  // إذا المستخدم نازل تحت وقلب الصفحة، منرجّعه لأول الشبكة
  const onSlideChange = (s: SwiperInstance) => {
    setPage(s.activeIndex)
    const top = rootRef.current?.getBoundingClientRect().top ?? 0
    if (top < 0) rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const PrevIcon = rtl ? CaretRight : CaretLeft
  const NextIcon = rtl ? CaretLeft : CaretRight
  const total = pages.length

  return (
    <section ref={rootRef} className="games-pager" aria-label={t('قائمة الألعاب', 'Games list')}>
      <Swiper
        key={rtl ? 'rtl' : 'ltr'} // سوايبر بحتاج يتعاد بناؤه لما يتغير اتجاه الصفحة
        dir={rtl ? 'rtl' : 'ltr'}
        modules={[Keyboard, A11y]}
        slidesPerView={1}
        spaceBetween={24}
        autoHeight
        keyboard={{ enabled: true, onlyInViewport: true }}
        a11y={{
          prevSlideMessage: t('الصفحة السابقة', 'Previous page'),
          nextSlideMessage: t('الصفحة التالية', 'Next page'),
        }}
        onSwiper={setSwiper}
        onSlideChange={onSlideChange}
        className="games-pager-swiper"
      >
        {pages.map((chunk, i) => (
          <SwiperSlide key={i}>
            <div className="games-grid games-grid--paged">
              {chunk.map((game) => (
                <GameProductCard
                  key={game.id}
                  game={game}
                  categoryName={categoryName.get(game.category_id)}
                  rating={ratings?.get(game.id)}
                />
              ))}
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      {total > 1 && (
        <nav className="games-pager-nav" aria-label={t('التنقل بين صفحات الألعاب', 'Games pages')}>
          <button
            type="button"
            className="games-pager-arrow"
            onClick={() => swiper?.slidePrev()}
            disabled={page === 0}
            aria-label={t('الصفحة السابقة', 'Previous page')}
          >
            <PrevIcon size={18} weight="bold" />
          </button>

          <div className="games-pager-dots">
            {pages.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`games-pager-dot ${i === page ? 'is-active' : ''}`}
                onClick={() => goTo(i)}
                aria-label={t(`الصفحة ${i + 1}`, `Page ${i + 1}`)}
                aria-current={i === page ? 'page' : undefined}
              />
            ))}
          </div>

          <span className="games-pager-count">
            {page + 1} / {total}
          </span>

          <button
            type="button"
            className="games-pager-arrow"
            onClick={() => swiper?.slideNext()}
            disabled={page === total - 1}
            aria-label={t('الصفحة التالية', 'Next page')}
          >
            <NextIcon size={18} weight="bold" />
          </button>
        </nav>
      )}
    </section>
  )
}
