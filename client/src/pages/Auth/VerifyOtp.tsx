import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ClipboardEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowClockwise, EnvelopeSimpleOpen, PencilSimple } from '@phosphor-icons/react'
import { FormError } from '../../components/ui/ui'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import { authApi } from '../../lib/endpoints'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useAuth } from '../../context/AuthContext'
import { safeNext } from './Login'
import './VerifyOtp.css'

const RESEND_COOLDOWN = 60
const DIGITS = 6

export default function VerifyOtp() {
  const { t } = usePreferences()
  usePageMeta(t('تأكيد الإيميل', 'Verify email'), undefined, { noindex: true })
  const [params] = useSearchParams()
  const { notify } = useToast()
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const next = safeNext(params.get('next'))

  const [email, setEmail]       = useState(params.get('email') ?? '')
  const [editingEmail, setEditingEmail] = useState(false)
  const [digits, setDigits]     = useState<string[]>(Array(DIGITS).fill(''))
  const [error, setError]       = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [cooldown, setCooldown] = useState(params.get('resend') ? 0 : RESEND_COOLDOWN)
  const autoResent = useRef(false)
  const inputsRef  = useRef<(HTMLInputElement | null)[]>([])

  /* countdown */
  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  /* auto-resend عند القدوم من صفحة الدخول */
  useEffect(() => {
    if (params.get('resend') && email && !autoResent.current) {
      autoResent.current = true
      void resend()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* focus أول خانة عند التحميل */
  useEffect(() => { inputsRef.current[0]?.focus() }, [])

  /* ── إعادة الإرسال ── */
  async function resend() {
    if (!email.trim()) { setError(t('اكتب إيميلك أولاً.', 'Enter your email first.')); return }
    setError(null)
    try {
      await authApi.resendOtp(email.trim().toLowerCase())
      notify(t('إذا الحساب بحاجة تأكيد، رح يوصلك كود جديد.', "If your account needs verification, you'll get a new code."))
      setCooldown(RESEND_COOLDOWN)
      setDigits(Array(DIGITS).fill(''))
      inputsRef.current[0]?.focus()
    } catch (err) { setError(errorMessage(err)) }
  }

  /* ── تغيير خانة ── */
  function handleChange(i: number, val: string) {
    const digit = val.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[i] = digit
    setDigits(next)
    if (digit && i < DIGITS - 1) inputsRef.current[i + 1]?.focus()
  }

  /* ── Backspace ── */
  function handleKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      inputsRef.current[i - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && i > 0)  inputsRef.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < DIGITS - 1) inputsRef.current[i + 1]?.focus()
  }

  /* ── Paste ── */
  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, DIGITS)
    if (!pasted) return
    const next = [...digits]
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i]!
    setDigits(next)
    const focusIdx = Math.min(pasted.length, DIGITS - 1)
    inputsRef.current[focusIdx]?.focus()
  }

  /* ── Submit ── */
  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const otp = digits.join('')
    if (otp.length < DIGITS) { setError(t('أدخل الكود المكوّن من 6 أرقام.', 'Enter the 6-digit code.')); return }
    setError(null)
    setSubmitting(true)
    try {
      const normalized = email.trim().toLowerCase()
      await authApi.verifyOtp(normalized, otp)
      // السيرفر بيفتح الجلسة عند التأكيد (verify-otp): منحمّل المستخدم وبنكمّل على طول بدون تسجيل دخول تاني
      const me = await refresh()
      if (me) {
        notify(t('تم تأكيد إيميلك، أهلاً فيك! 🎉', 'Email verified — welcome! 🎉'))
        navigate(me.role === 'ADMIN' && !params.get('next') ? '/admin' : next, { replace: true })
      } else {
        // ما انفتحت جلسة (سلوك قديم بالسيرفر): نرجع لتسجيل الدخول متل قبل
        notify(t('تم تأكيد إيميلك ✅ سجّل دخولك هلأ.', 'Email verified ✅ You can log in now.'))
        navigate(`/auth?tab=login&email=${encodeURIComponent(normalized)}${next !== '/' ? `&next=${encodeURIComponent(next)}` : ''}`, { replace: true })
      }
    } catch (err) {
      setError(errorMessage(err))
      setDigits(Array(DIGITS).fill(''))
      inputsRef.current[0]?.focus()
    } finally { setSubmitting(false) }
  }

  /* عرض الإيميل المخفي جزئياً: al****@gmail.com */
  function maskEmail(e: string) {
    const [user, domain] = e.split('@')
    if (!user || !domain) return e
    return `${user.slice(0, 2)}${'*'.repeat(Math.max(0, user.length - 2))}@${domain}`
  }

  return (
    <main className="otp-page">
      <div className="otp-card">

        {/* أيقونة */}
        <div className="otp-icon">📧</div>

        {/* عنوان */}
        <h1 className="otp-title">{t('تأكيد بريدك الإلكتروني', 'Verify your email')}</h1>
        <p className="otp-subtitle">
          {t('أدخل رمز التحقق المكوّن من 6 أرقام أُرسل إلى:', 'Enter the 6-digit verification code sent to:')}
        </p>

        {/* الإيميل مع زر تعديل */}
        {editingEmail ? (
          <div className="otp-email-edit">
            <input
              type="email"
              dir="ltr"
              className="otp-email-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              onBlur={() => setEditingEmail(false)}
              onKeyDown={(e) => { if (e.key === 'Enter') setEditingEmail(false) }}
            />
          </div>
        ) : (
          <button type="button" className="otp-email-display" onClick={() => setEditingEmail(true)}>
            <span dir="ltr">{maskEmail(email)}</span>
            <PencilSimple size={13} />
          </button>
        )}

        {/* الخانات الست */}
        <form onSubmit={handleSubmit} noValidate>
          <div className="otp-inputs" dir="ltr">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { inputsRef.current[i] = el }}
                className={`otp-input${d ? ' otp-input--filled' : ''}`}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                maxLength={1}
                value={d}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKey(i, e)}
                onPaste={i === 0 ? handlePaste : undefined}
                aria-label={t(`الرقم ${i + 1}`, `Digit ${i + 1}`)}
              />
            ))}
          </div>

          <FormError message={error} />

          <button type="submit" className="otp-submit" disabled={submitting || digits.join('').length < DIGITS}>
            <EnvelopeSimpleOpen size={16} weight="duotone" />
            {submitting ? t('جارٍ التأكيد...', 'Verifying...') : t('تأكيد الرمز والدخول للحساب', 'Verify & sign in')}
          </button>

          <div className="otp-actions">
            <button
              type="button"
              className="otp-resend"
              onClick={resend}
              disabled={cooldown > 0}
            >
              <ArrowClockwise size={14} />
              {cooldown > 0
                ? t(`إعادة الإرسال (${cooldown}ث)`, `Resend (${cooldown}s)`)
                : t('إعادة الإرسال', 'Resend code')}
            </button>
          </div>
        </form>

      </div>
    </main>
  )
}
