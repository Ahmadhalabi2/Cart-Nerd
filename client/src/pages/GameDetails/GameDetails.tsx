import { useAuth } from '../../context/AuthContext'
import { useId, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Cake, CalendarCheck, Clock, FileText, Gauge, Heart, ChatCircle, PencilSimple, PlayCircle, PaperPlaneTilt, Sparkle, Star, Tote, Trash, Truck, Users } from '@phosphor-icons/react'
import './GameDetails.css'
import { errorMessage } from '../../lib/api'
import { usePreferences } from '../../context/PreferencesContext'

/* ───────────────────────── Types ───────────────────────── */

export interface GameImage {
  src: string
  alt: string
}

export interface GameDetailsData {
  id: string
  title: string
  category: string
  rating: number                 // 0..5 (0 = لا يوجد تقييم بعد، بيختفي)
  description: string
  players: string                // مثال: "5-10 لاعبين"
  duration: string               // مثال: "30 دقيقة"
  difficulty: string             // مثال: "سهل"
  age: string                    // مثال: "+12 سنة"
  contents: string[]             // محتويات العلبة
  manualUrl?: string
  videoUrl?: string
  videoLength?: string           // مثال: "02:50"
  buyPrice: number
  rentPricePerDay: number
  rentMaxDays?: number
  deliveryNote?: string
  available: boolean
  images: GameImage[]            // أول صورة = الصورة الرئيسية
}

export interface GameReview {
  id: string
  author: string
  date: string                   // نص جاهز للعرض، مثال: "2026-11-21"
  rating: number
  text: string
}

export interface RelatedGame {
  id: string
  title: string
  category: string
  description: string
  image: string
  rating: number
  players: string
  duration: string
  buyPrice: number
  rentPricePerDay: number
  available: boolean
}

export interface ReviewDraft {
  author: string
  rating: number
  text: string
}

export interface GameDetailsProps {
  game: GameDetailsData
  reviews: GameReview[]
  related?: RelatedGame[]
  favoriteIds?: readonly string[]
  onBack?: () => void
  onToggleFavorite?: (gameId: string) => void
  onBuy?: (gameId: string) => void
  onRent?: (gameId: string) => void
  onOpenGame?: (gameId: string) => void
  onBrowseAll?: () => void
  /** ارمِ خطأ (throw) إذا فشل الإرسال ليظهر للمستخدم */
  onSubmitReview?: (draft: ReviewDraft) => void | Promise<void>
  /** حذف مراجعة — يظهر بس للأدمن */
  onDeleteReview?: (reviewId: string) => void | Promise<void>
  /** رسالة بدل نموذج التعليق لما onSubmitReview مش ممرّر */
  reviewsNotice?: string
}

/* ───────────────────────── Helpers ───────────────────────── */

const formatPrice = (n: number) => n.toLocaleString('en-US')

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const { t } = usePreferences()
  const full = Math.round(value)
  return (
    <span className="gd-stars" role="img" aria-label={t(`التقييم ${value} من 5`, `Rated ${value} out of 5`)}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} size={size} className={i < full ? 'on' : 'off'} weight="fill" aria-hidden="true" />
      ))}
    </span>
  )
}

/* ───────────────────────── Related card ───────────────────────── */

interface RelatedCardProps {
  game: RelatedGame
  isFavorite: boolean
  onToggleFavorite?: (id: string) => void
  onBuy?: (id: string) => void
  onRent?: (id: string) => void
  onOpen?: (id: string) => void
}

function RelatedCard({ game, isFavorite, onToggleFavorite, onBuy, onRent, onOpen }: RelatedCardProps) {
  const { t } = usePreferences()
  return (
    <article className="gd-rcard">
      <div className="gd-rcard-pic">
        <img src={game.image} alt="" loading="lazy" decoding="async" width={272} height={137} />
        <span className={`gd-avail ${game.available ? '' : 'off'}`}>
          <i aria-hidden="true" />
          {game.available ? t('متاحة', 'Available') : t('مؤجّرة', 'Rented out')}
        </span>
        <button
          type="button"
          className="gd-rcard-fav"
          aria-label={t(`إضافة ${game.title} للمفضلة`, `Add ${game.title} to favorites`)}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite?.(game.id)}
        >
          <Heart size={13} weight={isFavorite ? 'fill' : 'bold'} />
        </button>
        {game.rating > 0 && (
          <span className="gd-rcard-rate">
            {game.rating} <Star size={11} weight="fill" aria-hidden="true" />
          </span>
        )}
      </div>

      <p className="gd-rcard-tag">{game.category}</p>
      <h3>
        <button type="button" className="gd-rcard-title" onClick={() => onOpen?.(game.id)}>
          {game.title}
        </button>
      </h3>
      <p className="gd-rcard-desc">{game.description}</p>

      <div className="gd-rcard-chips">
        <span><Clock size={12} aria-hidden="true" /> {game.duration}</span>
        <span><Users size={12} aria-hidden="true" /> {game.players}</span>
      </div>

      <div className="gd-rcard-price">
        <div className="rent">
          <small>{t('استئجار من', 'Rent from')}</small>
          <b>{formatPrice(game.rentPricePerDay)} {t('ل.س /يوم', 'SYP/day')}</b>
        </div>
        <div>
          <small>{t('شراء بـ', 'Buy for')}</small>
          <b>{formatPrice(game.buyPrice)} {t('ل.س', 'SYP')}</b>
        </div>
      </div>

      <div className="gd-rcard-actions">
        <button type="button" className="gd-btn gd-btn--gold" disabled={!game.available} onClick={() => onRent?.(game.id)}>
          <CalendarCheck size={13} aria-hidden="true" /> {t('استأجر', 'Rent')}
        </button>
        <button type="button" className="gd-btn gd-btn--dark" onClick={() => onBuy?.(game.id)}>
          <Tote size={13} aria-hidden="true" /> {t('اشتري', 'Buy')}
        </button>
      </div>
    </article>
  )
}

/* ───────────────────────── Page body ───────────────────────── */

export default function GameDetails({
  game,
  reviews,
  related = [],
  favoriteIds = [],
  onBack,
  onToggleFavorite,
  onBuy,
  onRent,
  onOpenGame,
  onBrowseAll,
  onSubmitReview,
  onDeleteReview,
  reviewsNotice,
}: GameDetailsProps) {
  const { t } = usePreferences()
  const uid = useId()
  const [activeImage, setActiveImage] = useState(0)
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({})

  const { user } = useAuth()
  const knownName = (user?.name ?? '').trim()
  const [authorInput, setAuthor] = useState('')
  const author = knownName || authorInput
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<{ author?: string; text?: string; submit?: string }>({})
  const [submitting, setSubmitting] = useState(false)

  const isFavorite = favoriteIds.includes(game.id)
  const current = game.images[activeImage] ?? game.images[0]
  const mainBroken = current ? brokenImages[current.src] : true

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const next: typeof errors = {}
    if (author.trim().length < 2) next.author = t('اكتب اسمك (حرفين على الأقل).', 'Enter your name (at least 2 characters).')
    if (text.trim().length < 5) next.text = t('اكتب تعليقاً من 5 أحرف على الأقل.', 'Write a comment of at least 5 characters.')
    setErrors(next)
    if (next.author || next.text) return

    setSubmitting(true)
    try {
      await onSubmitReview?.({ author: author.trim(), rating, text: text.trim() })
      setAuthor('')
      setText('')
      setRating(5)
    } catch (err) {
      setErrors({ submit: errorMessage(err) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="gd-page">
      <div className="gd-wrap">

        {/* ── رأس الصفحة ── */}
        <div className="gd-back-row">
          <button type="button" className="gd-back" onClick={onBack}>
            {t('العودة إلى الألعاب', 'Back to games')} <ArrowRight size={13} aria-hidden="true" className="dir-flip" />
          </button>
        </div>

        <div className="gd-title-row">
          <h1>{t('تفاصيل اللعبة', 'Game details')}</h1>
        </div>

        {/* ══════════ بطاقة اللعبة ══════════ */}
        <section className="gd-card gd-main" aria-labelledby={`${uid}-title`}>

          {/* المعرض */}
          <div className="gd-gallery">
            <div className="gd-gallery-main">
              {current && !mainBroken ? (
                <img
                  src={current.src}
                  alt={current.alt}
                  onError={() => setBrokenImages((p) => ({ ...p, [current.src]: true }))}
                />
              ) : (
                <div className="gd-gallery-fallback" aria-hidden="true">🎲</div>
              )}
            </div>

            {game.images.length > 1 && (
              <div className="gd-thumbs" role="group" aria-label={t('صور اللعبة', 'Game photos')}>
                {game.images.map((img, i) => (
                  <button
                    type="button"
                    key={img.src}
                    className={`gd-thumb ${i === activeImage ? 'active' : ''}`}
                    aria-label={t(`عرض الصورة ${i + 1}`, `Show photo ${i + 1}`)}
                    aria-pressed={i === activeImage}
                    onClick={() => setActiveImage(i)}
                  >
                    <img width={200} height={150} src={img.src} alt="" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* المعلومات */}
          <div className="gd-info">
            <div className="gd-info-top">
              <span className="gd-chip-cat">{game.category}</span>
              {game.rating > 0 && (
                <span className="gd-rating-num">
                  {game.rating} / 5 <Star size={14} weight="fill" aria-hidden="true" />
                </span>
              )}
            </div>

            <h2 id={`${uid}-title`}>{game.title}</h2>
            <p className="gd-desc">{game.description}</p>

            <dl className="gd-meta">
              <div><dt><Users size={14} aria-hidden="true" /> {t('عدد اللاعبين:', 'Players:')}</dt><dd>{game.players}</dd></div>
              <div><dt><Clock size={14} aria-hidden="true" /> {t('مدة اللعب:', 'Play time:')}</dt><dd>{game.duration}</dd></div>
              <div><dt><Gauge size={14} aria-hidden="true" /> {t('الصعوبة:', 'Difficulty:')}</dt><dd>{game.difficulty}</dd></div>
              <div><dt><Cake size={14} aria-hidden="true" /> {t('العمر:', 'Age:')}</dt><dd>{game.age}</dd></div>
            </dl>

            {game.contents.length > 0 && (
              <div className="gd-contents">
                <h3>{t('محتويات العلبة:', "What's in the box:")}</h3>
                <ul>
                  {game.contents.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}

            {(game.manualUrl || game.videoUrl) && (
              <div className="gd-links">
                {game.manualUrl && (
                  <a className="gd-pill-link" href={game.manualUrl} target="_blank" rel="noopener noreferrer">
                    <FileText size={14} aria-hidden="true" /> {t('تحميل كتيب اللعبة', 'Download the rulebook')}
                  </a>
                )}
                {game.videoUrl && (
                  <a className="gd-pill-link" href={game.videoUrl} target="_blank" rel="noopener noreferrer">
                    <PlayCircle size={14} aria-hidden="true" /> {t('مشاهدة فيديو طريقة اللعبة', 'Watch the how-to-play video')}
                    {game.videoLength ? ` (${game.videoLength})` : ''}
                  </a>
                )}
              </div>
            )}

            <div className="gd-price-box">
              <div className="gd-price-row">
                <span>{t('سعر الشراء الدائم:', 'Purchase price:')}</span>
                <b className="gold">{formatPrice(game.buyPrice)} {t('ل.س', 'SYP')}</b>
              </div>
              <div className="gd-price-row">
                <span>
                  {t('سعر الإيجار اليومي', 'Daily rental price')}
                  {game.rentMaxDays ? t(` (حتى ${game.rentMaxDays} يوم)`, ` (up to ${game.rentMaxDays} days)`) : ''}:
                </span>
                <b>{formatPrice(game.rentPricePerDay)} {t('ل.س / يوم', 'SYP / day')}</b>
              </div>
              {game.deliveryNote && (
                <p className="gd-delivery"><Truck size={13} aria-hidden="true" /> {game.deliveryNote}</p>
              )}
            </div>

            <div className="gd-actions">
              <button type="button" className="gd-btn gd-btn--gold gd-btn--lg" disabled={!game.available} onClick={() => onRent?.(game.id)}>
                <CalendarCheck size={16} aria-hidden="true" /> {t('إيجار', 'Rent')} ({formatPrice(game.rentPricePerDay)} {t('ل.س/يوم', 'SYP/day')})
              </button>
              <button type="button" className="gd-btn gd-btn--dark gd-btn--lg" onClick={() => onBuy?.(game.id)}>
                <Tote size={16} aria-hidden="true" /> {t('شراء', 'Buy')} ({formatPrice(game.buyPrice)} {t('ل.س', 'SYP')})
              </button>
              <button
                type="button"
                className="gd-fav-btn"
                aria-label={isFavorite ? t('إزالة من المفضلة', 'Remove from favorites') : t('إضافة للمفضلة', 'Add to favorites')}
                title={isFavorite ? t('بالمفضلة', 'In favorites') : t('إضافة للمفضلة', 'Add to favorites')}
                aria-pressed={isFavorite}
                onClick={() => onToggleFavorite?.(game.id)}
              >
                <Heart size={22} weight={isFavorite ? 'fill' : 'bold'} />
              </button>
            </div>
            {!game.available && <p className="gd-unavail">{t('هذه اللعبة مؤجّرة حالياً، بتقدر تشتريها أو تختار لعبة ثانية.', 'This game is currently rented out. You can buy it or pick another game.')}</p>}
          </div>
        </section>

        {/* ══════════ التعليقات ══════════ */}
        <section className="gd-card gd-reviews" aria-labelledby={`${uid}-reviews`}>
          <header className="gd-sec-head">
            <div>
              <p className="gd-sec-tag gd-sec-tag--pink"><ChatCircle size={13} aria-hidden="true" /> {t('تجارب اللاعبين', 'Player experiences')}</p>
              <h2 id={`${uid}-reviews`} className="gd-sec-title gd-sec-title--purple">
                {t(`آراء وتعليقات اللاعبين حول «${game.title}»`, `What players say about “${game.title}”`)}
              </h2>
            </div>
            <span className="gd-count"><ChatCircle size={13} aria-hidden="true" /> {t(`${reviews.length} تعليق`, `${reviews.length} ${reviews.length === 1 ? 'comment' : 'comments'}`)}</span>
          </header>

          <div className="gd-reviews-grid">
            {!onSubmitReview ? (
              <div className="gd-form">
                <h3><PencilSimple size={15} aria-hidden="true" /> {t('شاركنا رأيك وتجربتك', 'Share your thoughts')}</h3>
                <p className="gd-empty">{reviewsNotice ?? t('سجّل دخول لتتمكن من كتابة تعليق على اللعبة.', 'Log in to leave a review for this game.')}</p>
              </div>
            ) : (
            <form className="gd-form" onSubmit={handleSubmit} noValidate>
              <h3><PencilSimple size={15} aria-hidden="true" /> {t('شاركنا رأيك وتجربتك', 'Share your thoughts')}</h3>

              {!knownName && (
                <>
              <label htmlFor={`${uid}-name`}>{t('اسمك', 'Your name')}</label>
              <input
                id={`${uid}-name`}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                autoComplete="name"
                maxLength={40}
                aria-invalid={!!errors.author}
                aria-describedby={errors.author ? `${uid}-name-err` : undefined}
              />
              {errors.author && <p className="gd-error" id={`${uid}-name-err`} role="alert">{errors.author}</p>}
                </>
              )}

              <span className="gd-label" id={`${uid}-rating`}>{t('تقييمك للعبة', 'Your rating')}</span>
              <div className="gd-rate-input" role="radiogroup" aria-labelledby={`${uid}-rating`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={t(`${n} من 5`, `${n} out of 5`)}
                    className={n <= rating ? 'on' : ''}
                    onClick={() => setRating(n)}
                  >
                    <Star size={26} weight="fill" aria-hidden="true" />
                  </button>
                ))}
              </div>

              <label htmlFor={`${uid}-text`}>{t('تعليقك عن اللعبة', 'Your comment')}</label>
              <textarea
                id={`${uid}-text`}
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('احكيلنا كيف كانت السهرة مع هاللعبة...', 'Tell us how game night went with this one...')}
                maxLength={500}
                aria-invalid={!!errors.text}
                aria-describedby={errors.text ? `${uid}-text-err` : undefined}
              />
              {errors.text && <p className="gd-error" id={`${uid}-text-err`} role="alert">{errors.text}</p>}
              {errors.submit && <p className="gd-error" role="alert">{errors.submit}</p>}

              <button type="submit" className="gd-btn gd-btn--gold gd-btn--lg" disabled={submitting}>
                <PaperPlaneTilt size={14} aria-hidden="true" /> {submitting ? t('جارٍ النشر...', 'Posting...') : t('نشر التعليق', 'Post comment')}
              </button>
            </form>
            )}

            <div className="gd-review-list" aria-live="polite">
              {reviews.length === 0 && <p className="gd-empty">{t('كن أول من يشاركنا رأيه بهاللعبة!', 'Be the first to share your thoughts on this game!')}</p>}
              {reviews.map((r) => (
                <article className="gd-review" key={r.id}>
                  <span className="gd-avatar" aria-hidden="true">{r.author.trim().charAt(0)}</span>
                  <div className="gd-review-head">
                    <b>{r.author}</b>
                    <time>{r.date}</time>
                  </div>
                  <Stars value={r.rating} size={12} />
                  <p>{r.text}</p>
                  {onDeleteReview && (
                    <button
                      type="button"
                      className="gd-review-del"
                      onClick={() => onDeleteReview(r.id)}
                      aria-label={t('حذف التعليق', 'Delete review')}
                    >
                      <Trash size={13} aria-hidden="true" /> {t('حذف', 'Delete')}
                    </button>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ══════════ اقتراحات ══════════ */}
        {related.length > 0 && (
          <section className="gd-card gd-related" aria-labelledby={`${uid}-related`}>
            <header className="gd-sec-head">
              <div>
                <p className="gd-sec-tag"><Sparkle size={13} aria-hidden="true" /> {t('اقتراحات على نفس الجو', 'Similar vibes')}</p>
                <h2 id={`${uid}-related`} className="gd-sec-title">{t('إذا ما عجبتك، في هدول ألعاب تانية بتشبهها!', 'Not quite it? Here are some similar games!')}</h2>
                <p className="gd-sec-sub">
                  {t(
                    `اخترنالك ألعاب قريبة من أجواء «${game.title}» وتصنيف ${game.category}.`,
                    `We picked games with a similar feel to “${game.title}” in the ${game.category} category.`,
                  )}
                </p>
              </div>
              <button type="button" className="gd-btn gd-btn--dark gd-browse" onClick={onBrowseAll}>
                {t('تصفح كل الألعاب', 'Browse all games')} <ArrowLeft size={13} aria-hidden="true" className="dir-flip" />
              </button>
            </header>

            <div className="gd-related-grid">
              {related.map((g) => (
                <RelatedCard
                  key={g.id}
                  game={g}
                  isFavorite={favoriteIds.includes(g.id)}
                  onToggleFavorite={onToggleFavorite}
                  onBuy={onBuy}
                  onRent={onRent}
                  onOpen={onOpenGame}
                />
              ))}
            </div>
          </section>
        )}

      </div>
    </main>
  )
}