import { useEffect, useState, lazy, Suspense } from 'react'
import { useLocation } from 'react-router-dom'
import { X } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { useAuth } from '../../context/AuthContext'
import face from '../../assets/kareem/face.webp'
import './AssistantButton.css'

const Assistant = lazy(() => import('../Assistant/Assistant'))

/** فتح المحادثة مرة أو سكّر التلميح: ما منرجع نعرض التلميح ولا النقطة البرتقالية */
const SEEN_KEY = 'kareem-seen'
/** بيتحط قبل ما يروح الزائر يسجّل دخول من المحادثة، لنرجع نفتحها بعد الدخول */
const REOPEN_KEY = 'kareem-reopen'
const TEASER_DELAY_MS = 6000

export default function AssistantButton() {
  const { t } = usePreferences()
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  // بعد أول فتحة منخلي المحادثة محمّلة (مخفية) لحتى ما يضيع رد عم يوصل
  const [mounted, setMounted] = useState(false)
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY) === '1')
  const [teaser, setTeaser] = useState(false)

  const markSeen = () => {
    setSeen(true)
    setTeaser(false)
    localStorage.setItem(SEEN_KEY, '1')
  }

  const show = () => {
    setMounted(true)
    setOpen(true)
    markSeen()
  }

  // رجعة من تسجيل الدخول: افتح المحادثة من جديد
  useEffect(() => {
    if (user && sessionStorage.getItem(REOPEN_KEY)) {
      sessionStorage.removeItem(REOPEN_KEY)
      show()
    }
  }, [user])

  // تلميح مرة وحدة للزائر الجديد بعد 6 ثواني (مو بلوحة الأدمن)
  useEffect(() => {
    if (seen || open || pathname.startsWith('/admin')) return
    const timer = window.setTimeout(() => setTeaser(true), TEASER_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [seen, open, pathname])

  // بالموبايل المحادثة شاشة كاملة: منوقف سكرول الصفحة تحتها
  useEffect(() => {
    document.documentElement.classList.toggle('kareem-open', open)
    return () => document.documentElement.classList.remove('kareem-open')
  }, [open])

  return (
    <>
      {teaser && !open && (
        <div className="kareem-teaser" role="status">
          <button type="button" className="kareem-teaser-open" onClick={show}>
            {t('محتار شو تلعب؟', 'Not sure what to play?')}
            <small>{t('اسألني، بلاقيلك لعبة بدقيقة 👋', "Ask me, I'll find you a game in a minute 👋")}</small>
          </button>
          <button type="button" className="kareem-teaser-x" onClick={markSeen} aria-label={t('إخفاء', 'Hide')}>
            <X size={16} weight="bold" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => (open ? setOpen(false) : show())}
        className={`assistant-fab${open ? ' assistant-fab--open' : ''}`}
        aria-label={open ? t('سكّر محادثة كريم', 'Close the chat with Kareem') : t('احكي مع كريم، رفيق اللعب', 'Chat with Kareem, your game buddy')}
        aria-expanded={open}
        title={t('كريم', 'Kareem')}
      >
        {open ? (
          <X size={28} weight="bold" />
        ) : (
          <>
            <img src={face} alt="" className="assistant-fab-face" />
            {!seen && <i className="assistant-fab-badge" />}
          </>
        )}
      </button>

      {mounted && (
        <Suspense fallback={null}>
          <Assistant open={open} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
