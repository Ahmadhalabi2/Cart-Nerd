import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SignIn, UserPlus } from '@phosphor-icons/react'

import { FormError } from '../../components/ui/ui'
import PasswordInput from '../../components/ui/PasswordInput'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { usePreferences } from '../../context/PreferencesContext'
import { usePageMeta } from '../../lib/usePageMeta'
import { ApiError, errorMessage } from '../../lib/api'
import { tr } from '../../lib/i18n'
import { safeNext } from './Login'
import './Auth.css'

type Tab = 'register' | 'login'
type RegField = 'name' | 'email' | 'phone' | 'password' | 'confirm'

function validateRegister(v: Record<RegField, string>): Partial<Record<RegField, string>> {
  const e: Partial<Record<RegField, string>> = {}
  if (!v.name.trim() || v.name.trim().length > 50)
    e.name = tr('الاسم مطلوب (حتى 50 حرف).', 'Name is required (up to 50 characters).')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()))
    e.email = tr('اكتب إيميل صحيح.', 'Enter a valid email.')
  if (v.phone.trim().length < 7 || v.phone.trim().length > 15 || !/^\+?[0-9]{7,15}$/.test(v.phone.trim()))
    e.phone = tr('رقم الموبايل غير صحيح، مثال: 0991234567 أو +963991234567', 'Invalid phone number, e.g. 0991234567 or +963991234567')
  if (v.password.length < 8 || v.password.length > 128)
    e.password = tr('كلمة السر من 8 لـ 128 حرف.', 'Password must be 8 to 128 characters.')
  if (v.confirm !== v.password)
    e.confirm = tr('كلمتا السر غير متطابقتين.', "Passwords don't match.")
  return e
}

export default function Auth() {
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const defaultTab: Tab = params.get('tab') === 'login' ? 'login' : 'register'

  usePageMeta(
    defaultTab === 'login' ? t('تسجيل الدخول', 'Log in') : t('إنشاء حساب', 'Sign up'),
    undefined,
    { noindex: true },
  )

  const { login, register } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [tab, setTab] = useState<Tab>(defaultTab)

  /* ── Register state ── */
  const [reg, setReg] = useState<Record<RegField, string>>({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [regErrors, setRegErrors] = useState<Partial<Record<RegField, string>>>({})
  const [regFormError, setRegFormError] = useState<string | null>(null)
  const [regSubmitting, setRegSubmitting] = useState(false)

  /* ── Login state ── */
  const [loginEmail, setLoginEmail] = useState(params.get('email') ?? '')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginSubmitting, setLoginSubmitting] = useState(false)

  const setRegField = (f: RegField) => (e: { target: { value: string } }) =>
    setReg((v) => ({ ...v, [f]: e.target.value }))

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
      if (user) {
        notify(t('تم إنشاء حسابك، أهلاً فيك! 🎉', 'Your account is ready — welcome! 🎉'))
        navigate(next, { replace: true })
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
      notify(t(`أهلاً ${user.name}! 🎲`, `Welcome, ${user.name}! 🎲`))
      const destination = user.role === 'ADMIN' && !params.get('next') ? '/admin' : next
      navigate(destination, { replace: true })
    } catch (err) {
      // حساب جديد ما تأكّد إيميله: منوديه على صفحة الكود، وهي بتبعتلو كود جديد لحالها
      if (err instanceof ApiError && err.status === 403 &&
          (err.code === 'EMAIL_NOT_VERIFIED' || /verification required/i.test(err.raw ?? ''))) {
        const email = loginEmail.trim().toLowerCase()
        navigate(`/verify?email=${encodeURIComponent(email)}&resend=1`, { replace: true })
        return
      }
      setLoginError(errorMessage(err))
    } finally {
      setLoginSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">

        {/* ── header ── */}
        <div className="auth-header">
          <p className="auth-eyebrow">🎲 {t('مساحتك الخاصة بكرت ونرد', 'Your Kart W Nard space')}</p>
          <h1 className="auth-title">
            {tab === 'register'
              ? t('خلّينا نتعرّف عليك! ✨', "Let's get to know you! ✨")
              : t('أهلاً فيك من جديد! ✨', 'Welcome back! ✨')}
          </h1>
          <p className="auth-subtitle">
            {tab === 'register'
              ? t('عبّي بياناتك وبنجهّزلك حساب عبر بريدك الإلكتروني.', "Fill in your details and we'll set up your account via email.")
              : t('ادخل لحسابك لتتابع طلباتك .', 'Log in to track your orders .')}
          </p>
        </div>

        {/* ── progress bar ── */}
        <div className="auth-progress">
          <span className={`auth-progress-bar${tab === 'register' ? ' auth-progress-bar--end' : ''}`} />
        </div>

        {/* ── تبويبان ── */}
        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            className={`auth-tab${tab === 'login' ? ' auth-tab--active' : ''}`}
            onClick={() => setTab('login')}
          >
            <SignIn size={15} />
            {t('تسجيل الدخول', 'Log in')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            className={`auth-tab${tab === 'register' ? ' auth-tab--active' : ''}`}
            onClick={() => setTab('register')}
          >
            <UserPlus size={15} />
            {t('إنشاء حساب جديد', 'Create account')}
          </button>
        </div>

        {/* ── إنشاء حساب ── */}
        {tab === 'register' && (
          <form className="auth-form" onSubmit={handleRegister} noValidate>
            <label className="auth-field">
              <span>{t('الاسم الكامل', 'Full name')}</span>
              <input value={reg.name} onChange={setRegField('name')} autoComplete="name" maxLength={50} />
              {regErrors.name && <p className="auth-field-error">{regErrors.name}</p>}
            </label>

            <label className="auth-field">
              <span>{t('البريد الإلكتروني (الإيميل)', 'Email')}</span>
              <input type="email" dir="ltr" value={reg.email} onChange={setRegField('email')} autoComplete="email" />
              {regErrors.email && <p className="auth-field-error">{regErrors.email}</p>}
            </label>

            <label className="auth-field">
              <span>{t('رقم الموبايل', 'Mobile number')}</span>
              <input value={reg.phone} onChange={setRegField('phone')} type="tel" dir="ltr" autoComplete="tel" placeholder="0991234567" maxLength={15} />
              {regErrors.phone && <p className="auth-field-error">{regErrors.phone}</p>}
            </label>

            <label className="auth-field">
              <span>{t('كلمة السر', 'Password')}</span>
              <PasswordInput dir="ltr" value={reg.password} onChange={setRegField('password')} autoComplete="new-password" />
              {regErrors.password && <p className="auth-field-error">{regErrors.password}</p>}
            </label>

            <label className="auth-field">
              <span>{t('تأكيد كلمة السر', 'Confirm password')}</span>
              <PasswordInput dir="ltr" value={reg.confirm} onChange={setRegField('confirm')} autoComplete="new-password" />
              {regErrors.confirm && <p className="auth-field-error">{regErrors.confirm}</p>}
            </label>

            <p className="auth-hint">
              🚀 {t('نستخدم بريدك الإلكتروني لتأكيد حسابك وعنوانك لتوصيل الألعاب لباب بيتك.', 'We use your email to verify your account and your address to deliver games to your door.')}
            </p>

            <FormError message={regFormError} />

            <button type="submit" className="auth-submit" disabled={regSubmitting}>
              {regSubmitting ? t('جارٍ الإنشاء...', 'Creating...') : t('متابعة وتأكيد البريد الإلكتروني ←', 'Continue & verify email →')}
            </button>
          </form>
        )}

        {/* ── تسجيل دخول ── */}
        {tab === 'login' && (
          <form className="auth-form" onSubmit={handleLogin} noValidate>
            <label className="auth-field">
              <span>{t('البريد الإلكتروني (الإيميل)', 'Email')}</span>
              <input type="email" dir="ltr" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} autoComplete="email" />
            </label>

            <label className="auth-field">
              <span>{t('كلمة السر', 'Password')}</span>
              <PasswordInput dir="ltr" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} autoComplete="current-password" />
            </label>

            <FormError message={loginError} />

            <button type="submit" className="auth-submit" disabled={loginSubmitting}>
              {loginSubmitting ? t('جارٍ الدخول...', 'Logging in...') : t('تسجيل الدخول ←', 'Log in →')}
            </button>
          </form>
        )}

      </div>
    </main>
  )
}
