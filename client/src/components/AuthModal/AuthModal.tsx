import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { SignIn, UserPlus, X } from '@phosphor-icons/react'
import PasswordInput from '../ui/PasswordInput'
import { FormError } from '../ui/ui'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { usePreferences } from '../../context/PreferencesContext'
import { ApiError, errorMessage } from '../../lib/api'
import { tr } from '../../lib/i18n'
import './AuthModal.css'

type Tab = 'register' | 'login'
type RegField = 'name' | 'email' | 'phone' | 'password' | 'confirm'

function validateRegister(v: Record<RegField, string>): Partial<Record<RegField, string>> {
  const e: Partial<Record<RegField, string>> = {}
  if (!v.name.trim() || v.name.trim().length > 50)
    e.name = tr('الاسم مطلوب (حتى 50 حرف).', 'Name is required (up to 50 characters).')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()))
    e.email = tr('اكتب إيميل صحيح.', 'Enter a valid email.')
  if (v.phone.trim().length !== 10 || !/^\+?[0-9]{7,15}$/.test(v.phone.trim()))
    e.phone = tr('رقم الموبايل لازم يكون 10 خانات، مثال: 0991234567', 'Mobile number must be 10 digits, e.g. 0991234567')
  if (v.password.length < 8 || v.password.length > 128)
    e.password = tr('كلمة السر من 8 لـ 128 حرف.', 'Password must be 8 to 128 characters.')
  if (v.confirm !== v.password)
    e.confirm = tr('كلمتا السر غير متطابقتين.', "Passwords don't match.")
  return e
}

interface Props {
  defaultTab?: Tab
  onClose: () => void
}

export default function AuthModal({ defaultTab = 'register', onClose }: Props) {
  const { t } = usePreferences()
  const { login, register } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const backdropRef = useRef<HTMLDivElement>(null)

  const [tab, setTab] = useState<Tab>(defaultTab)

  /* ── Register state ── */
  const [reg, setReg] = useState<Record<RegField, string>>({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [regErrors, setRegErrors] = useState<Partial<Record<RegField, string>>>({})
  const [regFormError, setRegFormError] = useState<string | null>(null)
  const [regSubmitting, setRegSubmitting] = useState(false)

  /* ── Login state ── */
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginSubmitting, setLoginSubmitting] = useState(false)

  /* Escape + scroll lock */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  /* ── Register submit ── */
  async function handleRegister(e: FormEvent) {
    e.preventDefault()
    setRegFormError(null)
    const found = validateRegister(reg)
    setRegErrors(found)
    if (Object.keys(found).length) return
    setRegSubmitting(true)
    try {
      const email = reg.email.trim().toLowerCase()
      const user = await register({ name: reg.name.trim(), email, phone: reg.phone.trim(), password: reg.password })
      onClose()
      if (user) {
        notify(t('تم إنشاء حسابك، أهلاً فيك! 🎉', 'Your account is ready — welcome! 🎉'))
      } else {
        notify(t('بعتنالك كود تأكيد على إيميلك.', 'We sent a verification code to your email.'))
        navigate(`/verify?email=${encodeURIComponent(email)}`, { replace: true })
      }
    } catch (err) {
      setRegFormError(errorMessage(err))
      if (err instanceof ApiError && err.status === 409)
        setRegErrors({ email: t('هالإيميل مسجّل من قبل.', 'This email is already registered.') })
    } finally {
      setRegSubmitting(false)
    }
  }

  /* ── Login submit ── */
  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setLoginError(null)
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError(t('اكتب الإيميل وكلمة السر.', 'Enter your email and password.'))
      return
    }
    setLoginSubmitting(true)
    try {
      const user = await login(loginEmail.trim(), loginPassword)
      onClose()
      notify(t(`أهلاً ${user.name}! 🎲`, `Welcome, ${user.name}! 🎲`))
      if (user.role === 'ADMIN') navigate('/admin', { replace: true })
    } catch (err) {
      setLoginError(errorMessage(err))
    } finally {
      setLoginSubmitting(false)
    }
  }

  const setRegField = (f: RegField) => (e: { target: { value: string } }) =>
    setReg((v) => ({ ...v, [f]: e.target.value }))

  return createPortal(
    <div
      className="am-backdrop"
      ref={backdropRef}
      onMouseDown={(e) => { if (e.target === backdropRef.current) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={t('تسجيل الدخول أو إنشاء حساب', 'Sign in or sign up')}
    >
      <div className="am-dialog">

        {/* ── إغلاق ── */}
        <button type="button" className="am-close" onClick={onClose} aria-label={t('إغلاق', 'Close')}>
          <X size={16} />
        </button>

        {/* ── header ── */}
        <div className="am-header">
          <p className="am-eyebrow">🎲 {t('مساحتك الخاصة بكرت ونرد', 'Your Kart W Nard space')}</p>
          <h2 className="am-title">
            {tab === 'register'
              ? t('خلّينا نتعرّف عليك! ✨', "Let's get to know you! ✨")
              : t('أهلاً فيك من جديد! ✨', 'Welcome back! ✨')}
          </h2>
          <p className="am-subtitle">
            {tab === 'register'
              ? t('عبّي بياناتك وبنجهّزلك حساب عبر بريدك الإلكتروني.', "Fill in your details and we'll set up your account via email.")
              : t('ادخل لحسابك لتتابع طلباتك وتأجّر ألعابك.', 'Log in to track your orders and rent games.')}
          </p>
        </div>

        {/* ── progress bar + تبويبين ── */}
        <div className="am-tabs-wrap">
          <div className="am-progress">
            <span className={`am-progress-bar${tab === 'login' ? ' am-progress-bar--login' : ''}`} />
          </div>
          <div className="am-tabs" role="tablist" data-tab={tab}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              className={`am-tab${tab === 'register' ? ' am-tab--active' : ''}`}
              onClick={() => setTab('register')}
            >
              <UserPlus size={15} />
              {t('إنشاء حساب جديد', 'Create account')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              className={`am-tab${tab === 'login' ? ' am-tab--active' : ''}`}
              onClick={() => setTab('login')}
            >
              <SignIn size={15} />
              {t('تسجيل الدخول', 'Log in')}
            </button>
          </div>
        </div>

        {/* ── محتوى التبويبين ── */}
        <div className="am-body">

          {/* إنشاء حساب */}
          {tab === 'register' && (
            <form className="am-form" onSubmit={handleRegister} noValidate>
              <label className="am-field">
                <span>{t('الاسم الكامل', 'Full name')}</span>
                <input value={reg.name} onChange={setRegField('name')} autoComplete="name" maxLength={50} />
                {regErrors.name && <p className="am-field-error">{regErrors.name}</p>}
              </label>

              <label className="am-field">
                <span>{t('البريد الإلكتروني (الإيميل)', 'Email')}</span>
                <input type="email" dir="ltr" value={reg.email} onChange={setRegField('email')} autoComplete="email" />
                {regErrors.email && <p className="am-field-error">{regErrors.email}</p>}
              </label>

              <label className="am-field">
                <span>{t('عنوان التوصيل', 'Delivery address')}</span>
                <input value={reg.phone} onChange={setRegField('phone')} type="tel" dir="ltr" autoComplete="tel" placeholder="0991234567" maxLength={10} />
                {regErrors.phone && <p className="am-field-error">{regErrors.phone}</p>}
              </label>

              <label className="am-field">
                <span>{t('كلمة السر', 'Password')}</span>
                <PasswordInput dir="ltr" value={reg.password} onChange={setRegField('password')} autoComplete="new-password" />
                {regErrors.password && <p className="am-field-error">{regErrors.password}</p>}
              </label>

              <label className="am-field">
                <span>{t('تأكيد كلمة السر', 'Confirm password')}</span>
                <PasswordInput dir="ltr" value={reg.confirm} onChange={setRegField('confirm')} autoComplete="new-password" />
                {regErrors.confirm && <p className="am-field-error">{regErrors.confirm}</p>}
              </label>

              <p className="am-hint">
                🚀 {t('نستخدم بريدك الإلكتروني لتأكيد حسابك وعنوانك لتوصيل الألعاب لباب بيتك.', 'We use your email to verify your account and your address to deliver games to your door.')}
              </p>

              <FormError message={regFormError} />

              <button type="submit" className="am-submit" disabled={regSubmitting}>
                {regSubmitting ? t('جارٍ الإنشاء...', 'Creating...') : t('متابعة وتأكيد البريد الإلكتروني ←', 'Continue & verify email →')}
              </button>
            </form>
          )}

          {/* تسجيل دخول */}
          {tab === 'login' && (
            <form className="am-form" onSubmit={handleLogin} noValidate>
              <label className="am-field">
                <span>{t('البريد الإلكتروني (الإيميل)', 'Email')}</span>
                <input type="email" dir="ltr" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} autoComplete="email" />
              </label>

              <label className="am-field">
                <span>{t('كلمة السر', 'Password')}</span>
                <PasswordInput dir="ltr" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} autoComplete="current-password" />
              </label>

              <FormError message={loginError} />

              <button type="submit" className="am-submit" disabled={loginSubmitting}>
                {loginSubmitting ? t('جارٍ الدخول...', 'Logging in...') : t('تسجيل الدخول ←', 'Log in →')}
              </button>
            </form>
          )}

        </div>
      </div>
    </div>,
    document.body,
  )
}
