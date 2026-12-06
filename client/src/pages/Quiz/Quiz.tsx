import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowCounterClockwise, ArrowLeft, ArrowRight, Baby, Books, Brain, Cards, Check, Detective, Feather, Fire, GraduationCap, Handshake,
  Hourglass, HouseLine, Lightning, PencilSimple, PuzzlePiece, Scales, Shuffle, Smiley, Sparkle,
  Strategy, Timer, Trophy, Users, UsersFour, UsersThree, X,
} from '@phosphor-icons/react'

import { ErrorState } from '../../components/ui/ui'
import { useAsync } from '../../lib/useAsync'
import { LEVEL_LABEL } from '../../lib/format'
import { FILTER_VALUES, loadCatalog } from '../Games/Games'
import GameProductCard from '../Games/GameProductCard'

// استيراد صور الشخصيات (بحسب المحتوى والمعنى)
import imgKnowingSelfM from '../../assets/photos/عم يعرف عن حالو.svg'
import imgKnowingSelfF from '../../assets/photos/عم تعرف على حالها.svg'
import imgPlayingCardsM from '../../assets/photos/عم يلعب شدة.svg'
import imgPlayingCardsF from '../../assets/photos/عم تلعب شدة.svg'
import imgIdeaM from '../../assets/photos/عم يعطي فكرة.svg'
import imgIdeaF from '../../assets/photos/عم تعطي فكرة.svg'
import imgDiceM from '../../assets/photos/عم يرمي النرد.svg'
import imgDiceF from '../../assets/photos/عم ترمي النرد.svg'
import imgJumpingM from '../../assets/photos/عم يقفز من الفرحة.svg'
import imgJumpingF from '../../assets/photos/عم تقفز من الفرحة.svg'
import imgTogether from '../../assets/photos/كريم وريم سوا.svg'
import imgChristmasM from '../../assets/photos/كريم كرسمسسسس.svg'
import imgChristmasF from '../../assets/photos/كرسمسسسس.svg'
import imgWelcome from '../../assets/photos/خلفية محتار (3).svg'

import './Quiz.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'

// «محتار؟» بيسأل نفس فلاتر صفحة الألعاب، وبالآخر بيفتح /games والفلاتر معبّاية (فكرة همام، 3 كانون الأول).
// «مو فارقة» = بلا فلتر لهالسؤال.
const ANY = 'any'

interface QuizAnswers {
  age?: string
  players?: string
  category?: string
  time?: string
  level?: string
}

type Key = keyof QuizAnswers

interface Question {
  key: Key
  title: string
  options: { value: string; label: string; icon: ReactNode }[]
}

type T = (ar: string, en: string) => string

// أيقونة لكل فئة حسب رقمها بالسيرفر، والباقي أيقونة عامة
const CATEGORY_ICON: Record<number, ReactNode> = {
  1: <Strategy weight="duotone" />, 2: <Smiley weight="duotone" />, 3: <Brain weight="duotone" />,
  4: <GraduationCap weight="duotone" />, 5: <Trophy weight="duotone" />, 6: <HouseLine weight="duotone" />,
  7: <Books weight="duotone" />, 8: <Handshake weight="duotone" />, 14: <Detective weight="duotone" />,
  15: <Cards weight="duotone" />,
}

const getQuestions = (t: T, categories: { id: number; name: string }[]): Question[] => {
  const any = { value: ANY, label: t('مو فارقة معي', "Doesn't matter"), icon: <Shuffle weight="duotone" /> }
  return [
    {
      key: 'age',
      title: t('لأي عمر اللعبة؟', 'What age is the game for?'),
      options: [
        { value: FILTER_VALUES.age[0], label: t('أطفال (أقل من 8)', 'Kids (under 8)'), icon: <Baby weight="duotone" /> },
        { value: FILTER_VALUES.age[1], label: t('يافعين (8-11)', 'Tweens (8-11)'), icon: <UsersThree weight="duotone" /> },
        { value: FILTER_VALUES.age[2], label: t('كبار (12 وأكثر)', 'Teens & adults (12+)'), icon: <Users weight="duotone" /> },
        any,
      ],
    },
    {
      key: 'players',
      title: t('قديش عدد اللاعبين؟', 'How many players?'),
      options: [
        { value: FILTER_VALUES.players[0], label: t('2-4 لاعبين', '2-4 players'), icon: <Users weight="duotone" /> },
        { value: FILTER_VALUES.players[1], label: t('5-8 لاعبين', '5-8 players'), icon: <UsersThree weight="duotone" /> },
        { value: FILTER_VALUES.players[2], label: t('9 أو أكثر', '9 or more'), icon: <UsersFour weight="duotone" /> },
        any,
      ],
    },
    {
      key: 'category',
      title: t('شو نوع اللعبة اللي بتفضلها؟', 'What type of game do you prefer?'),
      options: [
        ...categories.map((c) => ({
          value: String(c.id),
          label: c.name,
          icon: CATEGORY_ICON[c.id] ?? <PuzzlePiece weight="duotone" />,
        })),
        any,
      ],
    },
    {
      key: 'time',
      title: t('قديش معكم وقت؟', 'How much time do you have?'),
      options: [
        { value: FILTER_VALUES.time[0], label: t('أقل من 30 دقيقة', 'Under 30 minutes'), icon: <Lightning weight="duotone" /> },
        { value: FILTER_VALUES.time[1], label: t('30-60 دقيقة', '30-60 minutes'), icon: <Timer weight="duotone" /> },
        { value: FILTER_VALUES.time[2], label: t('أكتر من ساعة', 'Over an hour'), icon: <Hourglass weight="duotone" /> },
        any,
      ],
    },
    {
      key: 'level',
      title: t('شو مستوى الصعوبة اللي بناسبكن؟', 'What difficulty suits you?'),
      options: [
        { value: 'EASY', label: LEVEL_LABEL.EASY, icon: <Feather weight="duotone" /> },
        { value: 'MEDIUM', label: LEVEL_LABEL.MEDIUM, icon: <Scales weight="duotone" /> },
        { value: 'HARD', label: LEVEL_LABEL.HARD, icon: <Fire weight="duotone" /> },
        any,
      ],
    },
  ]
}

const STORAGE_KEY = 'kart-quiz-v3' // غيرنا النسخة لمسح البيانات القديمة
const AUTO_NEXT_MS = 380 // مهلة صغيرة ليشوف المستخدم اختياره قبل الانتقال
const THINK_MS = 1100 // "رفيق اللعبة عم يختار…" قبل النتيجة

interface QuizState {
  step: number
  answers: QuizAnswers
  done: boolean
  showWelcome: boolean
}

function readState(): QuizState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<QuizState>
      // إذا كان في تقدم سابق، ما نعرض الترحيب
      const hasProgress = (parsed.step ?? 0) > 0 || Object.keys(parsed.answers ?? {}).length > 0
      return {
        step: parsed.step ?? 0,
        answers: parsed.answers ?? {},
        done: parsed.done ?? false,
        showWelcome: hasProgress ? false : (parsed.showWelcome ?? true)
      }
    }
  } catch {
    /* تخزين معطّل */
  }
  return { step: 0, answers: {}, done: false, showWelcome: true }
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// دالة للتحقق من موسم الكريسماس (15 كانون الأول - 10 كانون الثاني)
function isChristmasSeason(): boolean {
  const now = new Date()
  const month = now.getMonth() + 1 // 1-12
  const day = now.getDate()

  // من 15 كانون الأول (12/15) لنهاية السنة
  if (month === 12 && day >= 15) return true
  // من بداية السنة حتى 10 كانون الثاني (1/10)
  if (month === 1 && day <= 10) return true

  return false
}

// صور كل سؤال (كريم وريم بالتناوب) - بحسب محتوى السؤال
const STEP_IMAGES = [
  [imgKnowingSelfM, imgKnowingSelfF],    // سؤال 1 (العمر): التعرف على النفس
  [imgPlayingCardsM, imgPlayingCardsF],  // سؤال 2 (اللاعبين): لعب الشدة
  [imgIdeaM, imgIdeaF],                  // سؤال 3 (نوع اللعبة): إعطاء فكرة
  [imgDiceM, imgDiceF],                  // سؤال 4 (الوقت): رمي النرد
  [imgJumpingM, imgJumpingF],            // سؤال 5 (الصعوبة): القفز من الفرحة
]

// دالة لاختيار الصورة المناسبة حسب السؤال
function getStepImage(step: number): string {
  // في موسم الكريسماس: نستخدم صور الكريسماس بالتناوب
  if (isChristmasSeason()) {
    return step % 2 === 0 ? imgChristmasM : imgChristmasF
  }

  // باقي الأوقات: نستخدم صور السؤال المناسبة
  const images = STEP_IMAGES[step] || STEP_IMAGES[0]
  return step % 2 === 0 ? images[0] : images[1]
}

export default function Quiz() {
  const { t, language } = usePreferences()
  usePageMeta(
    t('محتار؟', 'Not sure?'),
    t(
      'جاوب على 5 أسئلة سريعة ومنفتحلك الألعاب اللي بتناسب لمّتك.',
      "Answer 5 quick questions and we'll show you the games that fit your crew.",
    ),
  )
  const navigate = useNavigate()
  const catalog = useAsync(() => loadCatalog(), [])
  // بس الفئات اللي فيها ألعاب فعلاً، حتى ما يطلع خيار نتيجته فاضية
  const categories = useMemo(() => {
    const used = new Set(catalog.data?.games.filter((g) => g.status === 'ACTIVE').map((g) => g.category_id))
    return (catalog.data?.categories ?? []).filter((c) => used.has(c.id))
  }, [catalog.data])
  const QUESTIONS = useMemo(() => getQuestions(t, categories), [t, categories])
  const [state, setState] = useState<QuizState>(readState)
  const [direction, setDirection] = useState<'fwd' | 'back'>('fwd')
  const [thinking, setThinking] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [draftAnswers, setDraftAnswers] = useState<QuizAnswers>({})
  const resultsRef = useRef<HTMLElement>(null)
  const autoNext = useRef<number>(0)

  const { step: rawStep, answers, done, showWelcome } = state
  const step = Math.min(rawStep, QUESTIONS.length - 1)
  const q = QUESTIONS[step]
  const current = answers[q.key]
  const isLast = step === QUESTIONS.length - 1
  const answeredCount = QUESTIONS.filter((x) => answers[x.key]).length

  // حفظ التقدّم: لو حدّث الصفحة بيكمّل من مكانه
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* تجاهل */
    }
  }, [state])

  useEffect(() => () => window.clearTimeout(autoNext.current), [])

  // صور كل الأسئلة بتنحمّل بالخلفية من أول ما تفتح الصفحة (بدل ما كل سؤال يستنى صورته)،
  // وبنفكّ ترميزها قبل لتظهر فوراً. وبنخبّي الفوتر على الموبايل بحسب الـCSS.
  useEffect(() => {
    document.body.classList.add('quiz-active')
    const imgs = QUESTIONS.map((_, i) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = getStepImage(i)
      img.decode?.().catch(() => {})
      return img
    })
    return () => {
      document.body.classList.remove('quiz-active')
      imgs.length = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const goTo = useCallback((next: number) => {
    window.clearTimeout(autoNext.current)
    setDirection(next > step ? 'fwd' : 'back')
    setState((s) => ({ ...s, step: Math.max(0, Math.min(QUESTIONS.length - 1, next)), done: false }))
  }, [step, QUESTIONS.length])

  const finish = useCallback(() => {
    window.clearTimeout(autoNext.current)
    setThinking(!reducedMotion())
    setState((s) => ({ ...s, done: true }))
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [])

  useEffect(() => {
    if (!thinking) return
    const t = window.setTimeout(() => setThinking(false), THINK_MS)
    return () => window.clearTimeout(t)
  }, [thinking])

  const startQuiz = () => {
    setState((s) => ({ ...s, showWelcome: false }))
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  const choose = (value: string) => {
    setState((s) => ({ ...s, answers: { ...s.answers, [q.key]: value } }))
    // انتقال تلقائي للسؤال الجاي (آخر سؤال بيستنى زر "شوف النتيجة")
    if (!isLast) {
      window.clearTimeout(autoNext.current)
      autoNext.current = window.setTimeout(() => goTo(step + 1), AUTO_NEXT_MS)
    }
  }

  const restart = () => {
    setDirection('back')
    setState({ step: 0, answers: {}, done: false, showWelcome: true })
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  /* فتح لوحة التعديل — نسخ الإجابات الحالية للـ draft */
  const openEdit = () => {
    setDraftAnswers({ ...answers })
    setEditOpen(true)
  }

  /* تغيير إجابة في الـ draft فقط */
  const changeAnswer = (key: keyof QuizAnswers, value: string) => {
    setDraftAnswers((d) => ({ ...d, [key]: value }))
  }

  /* تأكيد التعديل — تطبيق الـ draft على الإجابات الفعلية ثم سكرول للنتائج */
  const confirmEdit = () => {
    setState((s) => ({ ...s, answers: draftAnswers }))
    setEditOpen(false)
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    }, 50)
  }

  /* إلغاء التعديل */
  const cancelEdit = () => {
    setEditOpen(false)
  }

  // الأرقام بالكيبورد بتختار، و Enter بيكمّل
  const onKeyDown = (e: KeyboardEvent) => {
    const n = Number(e.key)
    if (n >= 1 && n <= q.options.length) {
      e.preventDefault()
      choose(q.options[n - 1].value)
    } else if (e.key === 'Enter' && current && (e.target as HTMLElement).tagName !== 'BUTTON') {
      if (isLast) finish()
      else goTo(step + 1)
    }
  }

  const results = useMemo(() => {
    if (!done || !catalog.data) return []

    // فلترة بسيطة بناءً على الإجابات
    return catalog.data.games
      .filter((game) => {
        if (game.status !== 'ACTIVE') return false

        // فلتر العمر
        if (answers.age && answers.age !== ANY) {
          if (answers.age === '0-7' && game.min_age > 7) return false
          if (answers.age === '8-11' && (game.min_age < 8 || game.min_age > 11)) return false
          if (answers.age === '12+' && game.min_age < 12) return false
        }

        // فلتر عدد اللاعبين
        if (answers.players && answers.players !== ANY) {
          if (answers.players === '2-4' && (game.min_players > 4 || game.max_players < 2)) return false
          if (answers.players === '5-8' && (game.min_players > 8 || game.max_players < 5)) return false
          if (answers.players === '9+' && game.max_players < 9) return false
        }

        // فلتر الفئة
        if (answers.category && answers.category !== ANY) {
          const categoryId = parseInt(answers.category)
          if (!isNaN(categoryId) && game.category_id !== categoryId) return false
        }

        // فلتر الوقت
        if (answers.time && answers.time !== ANY) {
          const duration = game.play_duration_minutes
          if (answers.time === '0-30' && duration > 30) return false
          if (answers.time === '30-60' && (duration <= 30 || duration > 60)) return false
          if (answers.time === '60+' && duration <= 60) return false
        }

        // فلتر الصعوبة
        if (answers.level && answers.level !== ANY) {
          if (game.level_game !== answers.level) return false
        }

        return true
      })
      .sort((a, b) => {
        // ترتيب حسب التقييم
        const ratingA = catalog.data?.ratings.get(a.id)?.rating_avg ? parseFloat(catalog.data.ratings.get(a.id)!.rating_avg) : 0
        const ratingB = catalog.data?.ratings.get(b.id)?.rating_avg ? parseFloat(catalog.data.ratings.get(b.id)!.rating_avg) : 0
        return ratingB - ratingA
      })
      .slice(0, 3)
      .map((game) => ({ game, score: 85, reasons: ['تطابق مع اختياراتك'] }))
  }, [done, catalog.data, answers])

  const categoryName = useMemo(
    () => new Map(catalog.data?.categories.map((c) => [c.id, c.name]) ?? []),
    [catalog.data],
  )

  // ── صفحة الترحيب ──
  if (showWelcome) {
    return (
      <main className="quiz-page quiz-page--welcome">
        <h1 className="sr-only">{t('محتار؟ اختارلك لعبة', 'Not sure? Let us pick a game')}</h1>
        <section className="quiz-welcome">
          <div className="quiz-welcome-stage">
            <img className="quiz-welcome-img" src={imgWelcome} alt="" aria-hidden="true" />
            <div className="quiz-welcome-content">
              <div className="quiz-welcome-bubble">
                <div className="quiz-welcome-bubble-inner">
                  <h2>{t('أهلاً! معك كريم وريم', 'Hi! We are Kareem and Reem')}</h2>
                  <p>{t('جاوب على كم سؤال سريع، ونحن منخترلك اللعبة اللي بتناسب لمّتك.', 'Answer a few quick questions and we will pick the game that fits your crowd.')}</p>
                  <p className="quiz-welcome-note">
                    <Sparkle size={12} weight="fill" aria-hidden="true" />
                    {t('5 أسئلة، أقل من دقيقة', '5 questions, under a minute')}
                  </p>
                  <button type="button" className="primary-btn quiz-welcome-btn" onClick={startQuiz}>
                    {t('يلا نبلش!', 'Let us start!')}
                    <Sparkle size={16} weight="fill" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="quiz-welcome-sub">
            <p>{t('جاوب على كم سؤال سريع، ونحن منخترلك اللعبة اللي بتناسب لمّتك.', 'Answer a few quick questions and we will pick the game that fits your crowd.')}</p>
            <span className="quiz-welcome-chip">
              <Sparkle size={12} weight="fill" aria-hidden="true" />
              {t('5 أسئلة، أقل من دقيقة', '5 questions, under a minute')}
            </span>
          </div>
        </section>
      </main>
    )
  }


  // ── النتيجة ──
  if (done) {
    return (
      <main className="quiz-page">
        <section className="quiz-results container" aria-live="polite" ref={resultsRef}>
          {thinking || (catalog.loading && !catalog.data) ? (
            <div className="quiz-thinking" role="status">
              <span className="quiz-thinking-die" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <p>{t('رفيق اللعبة عم يختارلكم أحلى الألعاب…', 'Your game buddy is picking the best games for you…')}</p>
            </div>
          ) : catalog.error ? (
            <ErrorState error={catalog.error} onRetry={catalog.reload} />
          ) : (
            <>
              <header className="quiz-results-head">
                <span className="quiz-pill">
                  <Trophy size={15} weight="fill" aria-hidden="true" />
                  {t('لقينا لعبتك!', 'We found your game!')}
                </span>
                <h1>
                  {language === 'ar' ? (
                    <>هدول أكتر {results.length === 3 ? '3 ألعاب' : results.length === 2 ? 'لعبتين' : 'لعبة'} بيناسبوا جوّكم!</>
                  ) : results.length === 3 ? (
                    'These 3 games fit your vibe best!'
                  ) : results.length === 2 ? (
                    'These 2 games fit your vibe best!'
                  ) : (
                    'This game fits your vibe best!'
                  )}
                </h1>
                <p>{t('بناءً على إجاباتك، رفيق اللعبة رشّحلك هالتشكيلة الرهيبة:', 'Based on your answers, your game buddy picked this awesome lineup:')}</p>

                <button
                  type="button"
                  className="quiz-edit-btn"
                  onClick={() => editOpen ? cancelEdit() : openEdit()}
                  aria-expanded={editOpen}
                >
                  <PencilSimple size={14} />
                  {editOpen ? t('إلغاء التعديل', 'Cancel') : t('تعديل الإجابات', 'Edit answers')}
                </button>

                {/* لوحة تعديل الإجابات */}
                {editOpen && (
                  <div className="quiz-edit-panel" aria-label={t('تعديل إجاباتك', 'Edit your answers')}>
                    <div className="quiz-edit-panel-head">
                      <span>{t('اختر إجاباتك من جديد', 'Update your answers')}</span>
                      <button type="button" className="quiz-edit-close" onClick={cancelEdit}>
                        <X size={14} />
                      </button>
                    </div>
                    {QUESTIONS.map((qq) => (
                      <div key={qq.key} className="quiz-edit-section">
                        <p className="quiz-edit-section-title">{qq.title}</p>
                        <div className="quiz-edit-options">
                          {qq.options.map((o) => {
                            const selected = draftAnswers[qq.key] === o.value
                            return (
                              <button
                                key={o.value}
                                type="button"
                                className={`quiz-edit-option${selected ? ' is-selected' : ''}`}
                                onClick={() => changeAnswer(qq.key, o.value)}
                              >
                                <span className="quiz-edit-option-icon">{o.icon}</span>
                                <span>{o.label}</span>
                                {selected && <Check size={12} weight="bold" className="quiz-edit-check" />}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                    <div className="quiz-edit-panel-footer">
                      <button type="button" className="quiz-edit-cancel" onClick={cancelEdit}>
                        {t('إلغاء', 'Cancel')}
                      </button>
                      <button type="button" className="quiz-edit-confirm" onClick={confirmEdit}>
                        <Check size={15} weight="bold" />
                        {t('تأكيد وتحديث النتائج', 'Confirm & update results')}
                      </button>
                    </div>
                  </div>
                )}
              </header>

              {results.length > 0 ? (
                <div className="quiz-results-grid">
                  {results.map((m, i) => (
                    <GameProductCard
                      key={m.game.id}
                      className={`quiz-result-card ${i === 0 ? 'is-best' : ''}`}
                      game={m.game}
                      categoryName={categoryName.get(m.game.category_id)}
                      rating={catalog.data?.ratings.get(m.game.id)}
                      badge={
                        <span className={`quiz-match ${i === 0 ? 'is-best' : ''}`} title={t('نسبة التطابق مع إجاباتك', 'How well it matches your answers')}>
                          {i === 0 && <Sparkle size={12} weight="fill" aria-hidden="true" />}
                          {t(`تطابق ${m.score}%`, `${m.score}% match`)}
                        </span>
                      }
                      extra={
                        m.reasons.length > 0 && (
                          <ul className="quiz-reasons" aria-label={t('ليش رشّحناها', 'Why we picked it')}>
                            {m.reasons.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        )
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="quiz-empty">{t('ما في ألعاب متاحة حالياً، جرّب بعد شوي.', 'No games available right now. Try again in a bit.')}</p>
              )}

              <div className="quiz-results-actions">
                <Link className="primary-btn" to="/games">
                  {t('تصفّح باقي الألعاب', 'Browse all games')}
                </Link>
                <button type="button" className="ghost-btn" onClick={restart}>
                  <ArrowCounterClockwise size={16} aria-hidden="true" />
                  {t('أعد الاختبار', 'Retake the quiz')}
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    )
  }

  return (
    <main className="quiz-page">
      <h1 className="sr-only">{t('محتار؟ اختارلك لعبة', 'Not sure? Let us pick a game')}</h1>
      <section className="quiz-card" aria-labelledby="quiz-question" onKeyDown={onKeyDown}>
        <div className="quiz-card-top">
          <span className="quiz-count">
            {t(`سؤال ${step + 1} من ${QUESTIONS.length}`, `Question ${step + 1} of ${QUESTIONS.length}`)}
          </span>
          <span className="quiz-tag">{t('محتار؟', 'Not sure?')}</span>
        </div>

        <div
          className="quiz-progress"
          role="progressbar"
          aria-label={t('التقدّم بالأسئلة', 'Quiz progress')}
          aria-valuemin={0}
          aria-valuemax={QUESTIONS.length}
          aria-valuenow={answeredCount}
        >
          <i style={{ width: `${((step + (current ? 1 : 0)) / QUESTIONS.length) * 100}%` }} />
        </div>

        {/* key بيعيد تشغيل حركة الدخول مع كل سؤال */}
        <div key={step} className={`quiz-step is-${direction}`}>
          <div className="quiz-content-wrapper">
            {/* الشخصية على اليمين */}
            <div className="quiz-character">
              <img
                className="quiz-character-image"
                src={getStepImage(step)}
                alt=""
                aria-hidden="true"
                key={`img-${step}`}
              />
            </div>

            {/* السؤال والخيارات على اليسار */}
            <div className="quiz-question-side">
              <h2 id="quiz-question" className="quiz-question-title">{q.title}</h2>

              {q.key === 'category' && catalog.loading && !catalog.data && (
                <p className="quiz-count" role="status">{t('عم نجيب الفئات…', 'Loading categories…')}</p>
              )}

              <div
                className={`quiz-options ${q.options.length > 4 ? 'quiz-options-many' : ''}`}
                role="radiogroup"
                aria-labelledby="quiz-question"
              >
                {q.options.map((o, i) => {
                  const selected = current === o.value
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`quiz-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => choose(o.value)}
                      style={{ animationDelay: `${i * 45}ms` }}
                    >
                      <span className="quiz-option-icon" aria-hidden="true">
                        {o.icon}
                      </span>
                      <span className="quiz-option-label">{o.label}</span>
                      <kbd className="quiz-option-key" aria-hidden="true">
                        {i + 1}
                      </kbd>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="quiz-nav">
          <button
            type="button"
            className="quiz-prev"
            onClick={() => step === 0 ? setState((s) => ({ ...s, showWelcome: true })) : goTo(step - 1)}
          >
            <ArrowRight size={16} aria-hidden="true" className="dir-flip" />
            {t('السابق', 'Previous')}
          </button>
          {isLast ? (
            <button type="button" className="primary-btn quiz-next" onClick={finish} disabled={!current}>
              {t('شوف الألعاب', 'See the games')}
              <Sparkle size={16} weight="fill" aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="primary-btn quiz-next" onClick={() => goTo(step + 1)} disabled={!current}>
              {t('التالي', 'Next')}
              <ArrowLeft size={16} aria-hidden="true" className="dir-flip" />
            </button>
          )}
        </div>
      </section>
    </main>
  )
}