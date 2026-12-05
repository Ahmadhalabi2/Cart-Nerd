import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import './UndoSend.css'

const R = 34
const CIRC = 2 * Math.PI * R

/**
 * نافذة «كل شي تمام» قبل إرسال أي طلب: عدّاد 10 ثواني مع زر إلغاء.
 * ما في أي تواصل مع الباك إند خلال العدّاد؛ إذا انلغى ما بينبعت شي.
 *
 *   const undo = useUndoSend()
 *   undo.start(() => void sendOrder())   // بعد ما تخلص التحققات
 *   return <>…{undo.dialog}</>
 */
export function useUndoSend(seconds = 10) {
  const { t } = usePreferences()
  const [left, setLeft] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const action = useRef<(() => void) | null>(null)

  const stop = useCallback(() => {
    window.clearInterval(timer.current)
    timer.current = undefined
    action.current = null
    setLeft(null)
  }, [])

  const sendNow = useCallback(() => {
    const fn = action.current
    stop()
    fn?.()
  }, [stop])

  const start = useCallback(
    (fn: () => void) => {
      if (action.current) return // في عدّاد شغّال
      action.current = fn
      const endAt = Date.now() + seconds * 1000
      setLeft(seconds)
      timer.current = window.setInterval(() => {
        const rest = Math.ceil((endAt - Date.now()) / 1000)
        if (rest <= 0) sendNow()
        else setLeft(rest)
      }, 250)
    },
    [seconds, sendNow],
  )

  // لو طلع من الصفحة، ما بينبعت شي
  useEffect(() => () => window.clearInterval(timer.current), [])

  const pending = left !== null

  // إلغاء بزر Esc + تنبيه إذا سكّر التبويب قبل الإرسال + منع تمرير الصفحة
  useEffect(() => {
    if (!pending) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stop()
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [pending, stop])

  const dialog: ReactNode = pending
    ? createPortal(
        <div className="us-backdrop">
          <div className="us-card" role="alertdialog" aria-modal="true" aria-labelledby="us-title" aria-describedby="us-text">
            <div className="us-ring" aria-hidden="true">
              <svg viewBox="0 0 80 80">
                <circle className="us-ring-bg" cx="40" cy="40" r={R} />
                <circle
                  className="us-ring-fg"
                  cx="40"
                  cy="40"
                  r={R}
                  strokeDasharray={CIRC}
                  style={{ animationDuration: `${seconds}s` }}
                />
              </svg>
              <span className="us-count">{left}</span>
            </div>
            <h2 id="us-title">
              <CheckCircle size={20} weight="fill" aria-hidden="true" /> {t('كل شي تمام!', 'All good!')}
            </h2>
            <p id="us-text">
              {t(
                `منرسل طلبك بعد ${left} ثواني. إذا بدك تعدّل أو غيّرت رأيك، اضغط إلغاء.`,
                `We'll send your request in ${left} seconds. Want to change something? Press cancel.`,
              )}
            </p>
            <div className="us-actions">
              <button type="button" className="us-btn us-btn--cancel" onClick={stop} autoFocus>
                {t('إلغاء', 'Cancel')}
              </button>
              <button type="button" className="us-btn us-btn--send" onClick={sendNow}>
                {t('أرسل هلأ', 'Send now')}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null

  return { start, cancel: stop, pending, dialog }
}
