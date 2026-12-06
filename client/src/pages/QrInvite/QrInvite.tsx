import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, DiceFive, ShareNetwork, Storefront, UsersThree } from '@phosphor-icons/react'
import './QrInvite.css'
import imgWave from '../../assets/photos/qr-kareem-wave.webp'
import imgPair from '../../assets/photos/qr-kareem-reem.webp'
import { gamesApi } from '../../lib/endpoints'
import { formatPrice } from '../../lib/format'
import type { GameListItem } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'

/*
 * /qr-invite: الصفحة اللي بيفتحها الزائر لما يمسح QR البوستر (Demo Day وبعده).
 * هدف أول شاشة: مين نحنا + زر الاختبار. الباقي لمين بيضل.
 * التصميم المعتمد: drafts/2026-12-05-qr-landing (عند عيشات).
 */

const SEEN_KEY = 'kart-qr-seen' // زار الصفحة قبل؟ → «رجعت؟ نوّرت»
const QUIZ_KEY = 'kart-quiz-v3' // نفس مفتاح صفحة الاختبار
const QUIZ_TOTAL = 5
const GAMES_TIMEOUT = 5000 // ms: إذا الألعاب طوّلت أكتر، منخبّي القسم كله

type GamesState = { kind: 'loading' } | { kind: 'ok'; games: GameListItem[] } | { kind: 'hidden' }

function readSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) !== null
  } catch {
    return false
  }
}

/** رقم السؤال اللي وقف عنده بالاختبار (بهالتاب)، أو null إذا ما بلّش أو خلّص */
function readQuizQuestion(): number | null {
  try {
    const raw = sessionStorage.getItem(QUIZ_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as { step?: number; answers?: Record<string, unknown>; done?: boolean }
    const step = Math.max(0, Math.min(QUIZ_TOTAL - 1, Number(s.step) || 0))
    const started = step > 0 || Object.keys(s.answers ?? {}).length > 0
    return started && !s.done ? step + 1 : null
  } catch {
    return null
  }
}

/** الاسم بالعنوان بشكل اللوغو: نص حقيقي (Zain Black) + إطار + «و» ذهبية + نقاط «ت» ونجمة «ن» */
function Wordmark({ ar }: { ar: boolean }) {
  // النقاط والنجمة مقاسة على Zain Black بس، فمنستنى الخط قبل ما نحطهن
  const [ready, setReady] = useState(() => {
    try {
      return document.fonts.check('900 41px Zain', 'كرت ونرد')
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (ready || !ar || !document.fonts) return
    let alive = true
    document.fonts
      .load('900 41px Zain', 'كرت ونرد')
      .then((faces) => alive && faces.length > 0 && setReady(true))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [ready, ar])

  if (!ar) {
    return (
      <span className="qr-wm">
        <span className="qr-wm-line" aria-hidden="true">Kart W Nard</span>
        <span className="qr-wm-fill">Kart <span className="qr-wm-g">W</span> Nard</span>
      </span>
    )
  }

  return (
    <span className={`qr-wm qr-wm-ar${ready ? ' is-ready' : ''}`}>
      <span className="qr-wm-line" aria-hidden="true">كرت ونرد</span>
      <span className="qr-wm-fill">كرت <span className="qr-wm-g">و</span>نرد</span>
      <svg className="qr-wm-tdots" viewBox="0 0 362 190" aria-hidden="true">
        <circle cx="95" cy="95" r="95" />
        <circle cx="267" cy="95" r="95" />
      </svg>
      <svg className="qr-wm-star" viewBox="-10 -10 20 20" aria-hidden="true">
        <path d="M0-9C.9-3.2 3.2-.9 9 0 3.2.9.9 3.2 0 9-.9 3.2-3.2.9-9 0-3.2-.9-.9-3.2 0-9z" />
      </svg>
    </span>
  )
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // متصفحات قديمة أو بدون https
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      el.remove()
      return ok
    } catch {
      return false
    }
  }
}

export default function QrInvite() {
  const { t, language } = usePreferences()
  const { notify } = useToast()
  const ar = language === 'ar'

  usePageMeta(
    t('أهلين 👋', 'Hi 👋'),
    t(
      'ألعاب طاولة للإيجار والشراء. جرّب بالإيجار… وامتلك اللي بتحبه.',
      'Board games to rent and buy. Try by renting… keep the ones you love.',
    ),
    // صفحة البوستر بس: ما بدنا ياها بالبحث (الموقع الأساسي هو الصفحة الرئيسية)
    { noindex: true },
  )

  // التحية بتنقرا مرة وحدة: أول زيارة أو رجعة
  const [back] = useState(readSeen)
  useEffect(() => {
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      /* وضع التصفح الخاص */
    }
  }, [])

  const [quizQuestion] = useState(readQuizQuestion)

  const [games, setGames] = useState<GamesState>({ kind: 'loading' })
  useEffect(() => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true
        setGames({ kind: 'hidden' })
      }
    }, GAMES_TIMEOUT)
    gamesApi
      .list()
      .then((res: unknown) => {
        if (settled) return
        settled = true
        const items: GameListItem[] = Array.isArray(res)
          ? res
          : ((res as { items?: GameListItem[] } | null)?.items ?? [])
        // أحدث 3 ألعاب فيها نسخ متوفرة
        const fresh = items
          .filter((g) => g.available_quantity > 0 && g.status !== 'INACTIVE')
          .sort((a, b) => b.id - a.id)
          .slice(0, 3)
        setGames(fresh.length ? { kind: 'ok', games: fresh } : { kind: 'hidden' })
      })
      .catch(() => {
        if (settled) return
        settled = true
        setGames({ kind: 'hidden' })
      })
      .finally(() => window.clearTimeout(timer))
    return () => {
      settled = true
      window.clearTimeout(timer)
    }
  }, [])

  // منشارك الصفحة الرئيسية (مو /qr-invite) لحتى يضل عدد /qr-invite بسجل السيرفر = عدد مسحات البوستر
  const share = async () => {
    const url = `${window.location.origin}/`
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t('كرت ونرد', 'Kart W Nard'),
          text: t('سهرتك ناقصها كرت ونرد 🎲', 'Your night is missing Kart W Nard 🎲'),
          url,
        })
        return
      } catch (err) {
        // سكّر نافذة المشاركة بنفسه: ما منعمل شي
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    if (await copyText(url)) notify(t('نسخنا الرابط ✓ ابعتو لصاحبك', 'Link copied ✓ Send it to a friend'))
    else notify(url, 'info')
  }

  return (
    <main className="qr-page">
      <section className="qr-hero">
        <img className="qr-kareem" src={imgWave} alt="" width={336} height={504} />
        <div className="qr-bubble">
          <b>{back ? t('رجعت؟ نوّرت 😄', "You're back? Welcome 😄") : t('شفتنا عالبوستر؟ أهلين 👋', 'Saw us on the poster? Hi 👋')}</b>
          <span>{t('أنا كريم 🎲', "I'm Kareem 🎲")}</span>
        </div>
      </section>

      <div className="qr-copy">
        <h1>
          {t('سهرتك ناقصها ', 'Your night is missing ')}
          <Wordmark ar={ar} />
        </h1>
        <p>
          {t(
            'ألعاب طاولة للإيجار والشراء. جرّب بالإيجار… وامتلك اللي بتحبه.',
            'Board games to rent and buy. Try by renting… keep the ones you love.',
          )}
        </p>
      </div>

      <div className="qr-actions">
        <Link to="/quiz" className="primary-btn qr-quiz">
          <span className="qr-quiz-ic" aria-hidden="true">
            <DiceFive size={26} weight="duotone" />
          </span>
          <span className="qr-quiz-tx">
            <span className="qr-quiz-t1">
              {quizQuestion ? t('كمّل الاختبار', 'Continue the quiz') : t('محتار شو تلعب؟', 'Not sure what to play?')}
            </span>
            <span className="qr-quiz-t2">
              {quizQuestion
                ? t(`وقفت عند السؤال ${quizQuestion} من ${QUIZ_TOTAL}`, `You stopped at question ${quizQuestion} of ${QUIZ_TOTAL}`)
                : t('جاوب ع كم سؤال، ومنفتحلك ألعاب بتناسب اللمة', "Answer a few questions and we'll show you games that fit your crew.")}
            </span>
          </span>
          <ArrowLeft size={22} weight="bold" className="dir-flip" aria-hidden="true" />
        </Link>
        <Link to="/games" className="ghost-btn qr-browse">
          {t('تصفّح الألعاب', 'Browse games')}
          <ArrowLeft size={20} weight="bold" className="dir-flip" aria-hidden="true" />
        </Link>
      </div>

      {games.kind !== 'hidden' && (
        <section className="qr-sec" aria-busy={games.kind === 'loading'}>
          <div className="qr-head">
            <h2>{t('وصل جديد 🎲', 'Just arrived 🎲')}</h2>
            <Link to="/games">
              {t('كل الألعاب', 'All games')}
              <ArrowLeft size={18} weight="bold" className="dir-flip" aria-hidden="true" />
            </Link>
          </div>
          <div className="qr-cards">
            {games.kind === 'loading'
              ? [0, 1, 2].map((i) => (
                  <div className="qr-card" key={i} aria-hidden="true">
                    <div className="qr-cover qr-sk" />
                    <div className="qr-sk qr-sk-l1" />
                    <div className="qr-sk qr-sk-l2" />
                  </div>
                ))
              : games.games.map((g) => (
                  <Link to={`/games/${g.id}`} className="qr-card" key={g.id}>
                    <div className="qr-cover">
                      {g.primary_image_url && (
                        <img width={400} height={300} src={g.primary_image_url} alt="" loading="lazy" decoding="async" />
                      )}
                    </div>
                    {/* الاسم عربي دايماً: bdi لحتى ما تنقلب «!» بالإنجليزي */}
                    <div className="qr-card-nm"><bdi>{g.name}</bdi></div>
                    <div className="qr-card-pr">
                      {formatPrice(g.rental_price_per_day)}
                      {t('/يوم', '/day')}
                    </div>
                  </Link>
                ))}
          </div>
        </section>
      )}

      <div className="qr-tiles">
        <Link to="/subscriptions?tab=b2b" className="qr-tile">
          <span className="qr-tile-ic" aria-hidden="true">
            <Storefront size={22} weight="duotone" />
          </span>
          <span className="qr-tile-t1">{t('باقات المقاهي', 'Café plans')}</span>
          <span className="qr-tile-t2">{t('عندك مقهى؟ منأمّنلك الألعاب', 'Got a café? We bring the games')}</span>
        </Link>
        <Link to="/about" className="qr-tile">
          <span className="qr-tile-ic" aria-hidden="true">
            <UsersThree size={22} weight="duotone" />
          </span>
          <span className="qr-tile-t1">{t('مين نحنا؟', 'Who are we?')}</span>
          <span className="qr-tile-t2">{t('القصة والفريق', 'Our story and team')}</span>
        </Link>
      </div>

      <section className="qr-share">
        <div className="qr-share-tx">
          <h2>{t('جوز مش فرد', 'Better in pairs')}</h2>
          <p>{t('السهرة ما بتحلى لحالك… ابعت الموقع لصاحبك.', 'A game night is no fun alone… send the site to a friend.')}</p>
          <button type="button" className="qr-share-btn" onClick={share}>
            <ShareNetwork size={20} weight="bold" aria-hidden="true" />
            {t('شارك الرابط', 'Share the link')}
          </button>
        </div>
        <img src={imgPair} alt="" width={312} height={342} loading="lazy" decoding="async" />
      </section>

      <div className="qr-made">
        <span>{t('تم إنجاز المشروع خلال 11 يوم عمل', 'Built in 11 working days')}</span>
      </div>
    </main>
  )
}
