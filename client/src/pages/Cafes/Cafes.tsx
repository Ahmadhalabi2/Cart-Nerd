import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Clock, Coffee, MapPin } from '@phosphor-icons/react'
import { EmptyState, ErrorState } from '../../components/ui/ui'
import { CafeGridSkeleton } from '../../components/ui/Skeleton'
import { cafesApi } from '../../lib/endpoints'
import type { CafeListItem } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import './Cafes.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { tr } from '../../lib/i18n'
import { usePreferences } from '../../context/PreferencesContext'

export const cafeHours = (c: Pick<CafeListItem, 'opens_at' | 'closes_at'>) =>
  tr(`يومياً من ${c.opens_at} حتى ${c.closes_at}`, `Daily, ${c.opens_at} to ${c.closes_at}`)

const CARDS_PER_PAGE = 6

export default function Cafes() {
  const { t } = usePreferences()
  usePageMeta(
    t('المقاهي الشريكة', 'Partner cafés'),
    t(
      'مقاهي شركائنا عندها مكتبة من ألعاب كرت ونرد جاهزة. شوف ألعاب كل مقهى قبل ما تروح.',
      "Our partner cafés have a ready library of Kart W Nard games. Check out each café's games before you go.",
    ),
  )

  const { data, error, loading, reload } = useAsync((signal) => cafesApi.list(signal), [])
  const cafes = data?.filter((c: any) => c.status === 'ACTIVE') ?? []

  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(cafes.length / CARDS_PER_PAGE)
  const visible = cafes.slice(page * CARDS_PER_PAGE, page * CARDS_PER_PAGE + CARDS_PER_PAGE)
  const gridRef = useRef<HTMLDivElement>(null)

  function goTo(p: number) {
    setPage(p)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <section className="cafes-page">
      {/* ── Header ── */}
      <div className="cafes-header">
        <p className="cafes-eyebrow">
          {t('✦ قهوتك أطيب مع لعبة ✦', '✦ Coffee is better with a game ✦')}
        </p>
        <h1 className="cafes-title">{t('المقاهي الشريكة', 'Partner Cafés')}</h1>
        <p className="cafes-subtitle">
          {t(
            'اختار مقهى قريب عليك، شوف الألعاب المتوفرة فيه، واحجز طاولتك وأهلك مسبقاً.',
            'Pick a nearby café, browse its available games, and reserve your table ahead of time.',
          )}
        </p>
      </div>

      {/* ── Content ── */}
      {loading && !data ? (
        <CafeGridSkeleton count={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : cafes.length === 0 ? (
        <EmptyState
          icon={<Coffee size={28} />}
          title={t('ما في مقاهي حالياً', 'No cafés yet')}
          text={t('رح نضيف مقاهي شريكة قريباً.', "We'll be adding partner cafés soon.")}
        />
      ) : (
        <>
          <div className="cafes-grid" ref={gridRef}>
            {visible.map((cafe: any) => (
              <CafeCard key={cafe.id} cafe={cafe} />
            ))}
          </div>

          {/* ── Pagination ── */}
          {totalPages > 1 && (
            <div className="cafes-pagination">
              <button
                className="cafes-pag-arrow"
                onClick={() => goTo(Math.max(0, page - 1))}
                disabled={page === 0}
                aria-label={t('الصفحة السابقة', 'Previous page')}
              >
                <ArrowRight size={16} />
              </button>

              <div className="cafes-pag-dots">
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    className={`cafes-pag-dot${i === page ? ' active' : ''}`}
                    onClick={() => goTo(i)}
                    aria-label={t(`صفحة ${i + 1}`, `Page ${i + 1}`)}
                    aria-current={i === page ? 'page' : undefined}
                  />
                ))}
              </div>

              <button
                className="cafes-pag-arrow"
                onClick={() => goTo(Math.min(totalPages - 1, page + 1))}
                disabled={page === totalPages - 1}
                aria-label={t('الصفحة التالية', 'Next page')}
              >
                <ArrowLeft size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function CafeCard({ cafe }: { cafe: CafeListItem }) {
  const { t } = usePreferences()

  return (
    <article className="cafe-card">
      {/* ── صورة ── */}
      <Link to={`/cafes/${cafe.id}`} className="cafe-card-img-wrap" tabIndex={-1} aria-hidden="true">
        {cafe.primary_image_url
          ? <img src={cafe.primary_image_url} alt={cafe.name} width={400} height={300} loading="lazy" decoding="async" />
          : <div className="cafe-card-img-placeholder"><Coffee size={42} /></div>
        }
        {/* التقييم بيظهر بس إذا السيرفر بعت رقم حقيقي */}
        {Number(cafe.rating_avg) > 0 && (
          <span className="cafe-card-rating">{Number(cafe.rating_avg).toFixed(1)} ★</span>
        )}
      </Link>

      {/* ── محتوى ── */}
      <div className="cafe-card-body">
        <h2 className="cafe-card-name">
          <Link to={`/cafes/${cafe.id}`}>{cafe.name}</Link>
        </h2>

        <p className="cafe-card-desc">{cafe.description}</p>

        <ul className="cafe-card-meta">
          <li><Clock size={13} /> {cafeHours(cafe)}</li>
          <li><MapPin size={13} /> {cafe.address}</li>
        </ul>

        <Link to={`/cafes/${cafe.id}`} className="cafe-card-btn">
          {t('التفاصيل وحجز لعبة بالمقهى', 'Details & book a game')} 🎲
        </Link>
      </div>
    </article>
  )
}
