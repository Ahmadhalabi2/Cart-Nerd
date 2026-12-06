import { createContext, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Question, Warning } from '@phosphor-icons/react'
import { usePreferences } from './PreferencesContext'
import './confirm.css'

/**
 * نافذة تأكيد بهوية الموقع بدل window.confirm:
 *   const confirm = useConfirm()
 *   if (!(await confirm({ title: 'حذف العنوان؟', tone: 'danger' }))) return
 */
export interface ConfirmOptions {
  title: string
  message?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** danger = حذف/إزالة (زر أحمر) */
  tone?: 'danger' | 'default'
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [closing, setClosing] = useState(false)

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        setClosing(false)
        setPending({ ...options, resolve })
      }),
    [],
  )

  const settle = useCallback(
    (ok: boolean) => {
      if (!pending || closing) return
      pending.resolve(ok)
      setClosing(true)
      window.setTimeout(() => {
        setPending(null)
        setClosing(false)
      }, 160)
    },
    [pending, closing],
  )

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmDialog {...pending} closing={closing} onSettle={settle} />}
    </ConfirmContext.Provider>
  )
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  closing,
  onSettle,
}: ConfirmOptions & { closing: boolean; onSettle: (ok: boolean) => void }) {
  const { t } = usePreferences()
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // التركيز على "إلغاء" (الخيار الآمن)، ونرجّع التركيز لمكانه بعد الإغلاق
    const previous = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onSettle(false)
      return
    }
    // حصر التنقل بالـ Tab داخل النافذة
    if (e.key === 'Tab' && dialogRef.current) {
      const nodes = dialogRef.current.querySelectorAll<HTMLElement>('button')
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  const Icon = tone === 'danger' ? Warning : Question

  return (
    <div className={`kc-backdrop ${closing ? 'is-closing' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onSettle(false)}>
      <div
        ref={dialogRef}
        className={`kc-dialog kc-dialog--${tone}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="kc-title"
        aria-describedby={message ? 'kc-message' : undefined}
        onKeyDown={onKeyDown}
      >
        <span className="kc-icon" aria-hidden="true">
          <Icon size={24} />
        </span>
        <h2 id="kc-title">{title}</h2>
        {message && <p id="kc-message">{message}</p>}
        <div className="kc-actions">
          <button type="button" className={`kc-btn kc-btn--confirm kc-btn--${tone}`} onClick={() => onSettle(true)}>
            {confirmLabel ?? t('تأكيد', 'Confirm')}
          </button>
          <button ref={cancelRef} type="button" className="kc-btn kc-btn--cancel" onClick={() => onSettle(false)}>
            {cancelLabel ?? t('خليها', 'Keep it')}
          </button>
        </div>
      </div>
    </div>
  )
}

export function useConfirm() {
  const value = useContext(ConfirmContext)
  if (!value) throw new Error('useConfirm must be used inside ConfirmProvider')
  return value
}
