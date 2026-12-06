import React, { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Star } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { cafeApplicationsApi, packagesApi, subscriptionsApi } from '../../lib/endpoints'
import type { CafeApplication, Package } from '../../lib/types'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import './Subscriptions.css'

/* ══════════════════════════════════════════
   قسم المقاهي B2B — باقتين (Pro وMax) + نموذج طلب، حسب تصميم «اشتراكات المقاهي» (3 كانون الأول)
   الربط مع الباك إند:
   - الباقات: GET /packages?kind=B2B (بالاسم pro / max). إذا لسا ما في باقات بالسيرفر منعرض أرقام التصميم.
   - ما عندك مقهى: POST /cafe-applications (الباقة والمسؤول والطاولات ويوم التبديل بتنضاف للوصف).
   - عندك طلب قيد المراجعة: منعرض حالته بدل النموذج (الباك بيرفض طلب تاني).
   - مقهاك مقبول: POST /cafes/me/subscription بالباقة المختارة.
══════════════════════════════════════════ */

export type CafePlanId = 'pro' | 'max'

export interface CafePlan {
  id: CafePlanId
  label: string
  games: number
  price: number
  icons: string
  tagAr: string
  tagEn: string
  descAr: string
  descEn: string
  featuresAr: string[]
  featuresEn: string[]
  tiers: { tier: 'A' | 'B' | 'C'; count: string }[]
  summaryAr: string
  summaryEn: string
}

export const CAFE_PLANS: CafePlan[] = [
  {
    id: 'pro', label: 'Pro', games: 5, price: 450000, icons: '☕🎲',
    tagAr: 'شريك دائم · للمقاهي والكافيهات', tagEn: 'Ongoing partner · cafés and coffee shops',
    descAr: 'لمقهى بدو يجرّب ركن ألعاب متجدد يجذب الزبائن ويطوّل قعدتهم بدون أي تعقيد.',
    descEn: 'For a café that wants to try a fresh games corner that draws customers and keeps them longer, with no hassle.',
    featuresAr: [
      '5 ألعاب متنوعة أسبوعياً (3 من فئة A أو B + 2 من فئة C)',
      'بطاقات شرح مبسطة (Rule Cards) لكل طاولة + بطاقة «لعبة الأسبوع»',
      'جلسة تعريف 15 دقيقة للموظفين على شرح الألعاب للزبائن',
      'تقرير شهري بالألعاب الأكثر لعباً والمقهى نقطة استلام وإرجاع لزبائن كرت ونرد',
    ],
    featuresEn: [
      '5 varied games a week (3 from tier A or B + 2 from tier C)',
      'Simple rule cards for every table + a “game of the week” card',
      'A 15-minute session showing your staff how to explain the games',
      'A monthly report of the most-played games; your café becomes a Kart W Nard pickup and return point',
    ],
    tiers: [{ tier: 'A', count: '1-2' }, { tier: 'B', count: '1-2' }, { tier: 'C', count: '2' }],
    summaryAr: '5 ألعاب أسبوعياً (3 من فئة A أو B + 2 من فئة C) + بطاقات شرح لكل طاولة + جلسة تعريف للموظفين',
    summaryEn: '5 games a week (3 from tier A or B + 2 from tier C) + rule cards for every table + a staff session',
  },
  {
    id: 'max', label: 'Max', games: 9, price: 750000, icons: '👑🎲',
    tagAr: 'شريك كامل · للمقاهي والأندية', tagEn: 'Full partner · cafés and clubs',
    descAr: 'لمقهى صارت الألعاب جزء أساسي من هويته وبدو مكتبة شاملة مع سهرات تفاعلية بإدارة فريقنا.',
    descEn: 'For a café where games are part of its identity: a full library plus game nights run by our team.',
    featuresAr: [
      '9 ألعاب متنوعة أسبوعياً من كل الفئات (A · B · C)',
      'جميع مزايا باقة Pro (Rule Cards + لعبة الأسبوع + تدريب الموظفين + التقرير ونقطة الاستلام)',
      'سهرة ألعاب شهرية بإدارة Game Master من كرت ونرد',
      'استبدال فوري لأي قطعة ناقصة + ظهور كشريك كامل على منصاتنا وأولوية بالترتيب',
    ],
    featuresEn: [
      '9 varied games a week from every tier (A · B · C)',
      'Everything in Pro (rule cards + game of the week + staff session + report and pickup point)',
      'A monthly game night run by a Kart W Nard Game Master',
      'Instant replacement of any missing piece + featured as a full partner on our channels, with priority ranking',
    ],
    tiers: [{ tier: 'A', count: '3' }, { tier: 'B', count: '3' }, { tier: 'C', count: '3' }],
    summaryAr: '9 ألعاب أسبوعياً من كل الفئات (A·B·C) + سهرة Game Master + استبدال فوري لأي قطعة ناقصة',
    summaryEn: '9 games a week from every tier (A·B·C) + a Game Master night + instant replacement of missing pieces',
  },
]

export const CITIES_AR = ['دمشق', 'حلب', 'حمص', 'حماة', 'اللاذقية', 'طرطوس', 'دير الزور', 'الرقة', 'درعا', 'السويداء', 'القنيطرة', 'إدلب', 'أخرى']
export const CITIES_EN = ['Damascus', 'Aleppo', 'Homs', 'Hama', 'Latakia', 'Tartus', 'Deir ez-Zor', 'Raqqa', "Dar'a", 'As-Suwayda', 'Quneitra', 'Idlib', 'Other']

export interface CafeFormData {
  cafeName: string
  phone: string
  city: string
  address: string
  opensAt: string
  closesAt: string
  notes: string
}

/* الـ API بيرجع القوائم كمصفوفة أو {items} */
export function asList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  return ((value as { items?: T[] } | null)?.items) ?? []
}

export const fmtPrice = (n: number) => n.toLocaleString('en-US')

/* إذا عبّى الزائر النموذج وهو مو مسجّل، منحفظه لحتى يرجع من تسجيل الدخول ويلاقيه */
export const CAFE_DRAFT_KEY = 'kn_cafe_request_draft'

export function readCafeDraft(): { planId: CafePlanId; form: CafeFormData } | null {
  try {
    const raw = sessionStorage.getItem(CAFE_DRAFT_KEY)
    if (!raw) return null
    sessionStorage.removeItem(CAFE_DRAFT_KEY)
    const draft = JSON.parse(raw)
    if ((draft?.planId === 'pro' || draft?.planId === 'max') && draft.form) {
      const f = draft.form
      return {
        planId: draft.planId,
        form: {
          cafeName: f.cafeName ?? '', phone: f.phone ?? '', city: f.city ?? '', address: f.address ?? '',
          opensAt: f.opensAt || '09:00', closesAt: f.closesAt || '23:00', notes: f.notes ?? '',
        },
      }
    }
  } catch {
    /* مسودة تالفة: منبلش من الصفر */
  }
  return null
}

export function B2BSection() {
  const { t, language } = usePreferences()
  const { notify } = useToast()
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const en = language === 'en'

  const [draft] = useState(readCafeDraft)

  /* التصميم بيبدأ على Max مختارة */
  const [planId, setPlanId] = useState<CafePlanId>(draft?.planId ?? 'max')
  const plan = CAFE_PLANS.find((p) => p.id === planId)!

  /* باقات المقاهي الحقيقية من السيرفر، إذا موجودة */
  const b2bPackages = useAsync((signal) => packagesApi.list('B2B', signal), [])
  const serverPkg = (id: CafePlanId) =>
    asList<Package>(b2bPackages.data).find((p) => p.name.trim().toLowerCase() === id)
  const priceOf = (p: CafePlan) => {
    const pkg = serverPkg(p.id)
    return pkg ? Number(pkg.monthly_price) : p.price
  }
  const gamesOf = (p: CafePlan) => serverPkg(p.id)?.games_per_week ?? p.games

  /* طلبات مقهاي: بتحدد إذا منقدّم طلب مقهى، أو منستنى المراجعة، أو منطلب الباقة مباشرة */
  const myApps = useAsync(
    (signal) => (user && !isAdmin ? cafeApplicationsApi.listMine(signal) : Promise.resolve([])),
    [user?.id, isAdmin],
  )
  const apps = asList<CafeApplication>(myApps.data)
  const approved = apps.find((a) => a.status === 'APPROVED')
  const pending = apps.find((a) => a.status === 'PENDING')
  /* آخر طلب مرفوض (الأحدث أولاً): منعرض سببه للمتقدّم */
  const rejected = !pending && !approved ? apps.find((a) => a.status === 'REJECTED') : undefined

  const cities = en ? CITIES_EN : CITIES_AR
  const [form, setForm] = useState<CafeFormData>(() => draft?.form ?? {
    cafeName: '',
    phone: '',
    city: cities[0],
    address: '',
    opensAt: '09:00',
    closesAt: '23:00',
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState<null | 'application' | 'subscription'>(null)

  const isValid = !!(
    form.cafeName.trim() && form.phone.trim() && form.city && form.address.trim() &&
    form.opensAt && form.closesAt
  )

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  function scrollToForm() {
    document.getElementById('cafe-request')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /* راجع من تسجيل الدخول ومعه مسودة: منوديه عالنموذج مباشرة */
  useEffect(() => {
    if (!draft) return
    const id = window.setTimeout(() => {
      document.getElementById('cafe-request')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
    return () => window.clearTimeout(id)
  }, [draft])

  const undo = useUndoSend()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!user) {
      try {
        sessionStorage.setItem(CAFE_DRAFT_KEY, JSON.stringify({ planId, form }))
      } catch {
        /* التخزين مقفول: بيرجع يعبّيه */
      }
      notify(t('سجّل دخول أولاً، وبترجع لهون وطلبك محفوظ.', 'Log in first; you’ll come back here with your request kept.'))
      navigate(`/login?next=${encodeURIComponent('/subscriptions?tab=b2b#cafe-request')}`)
      return
    }
    if (isAdmin) {
      notify(t('حسابات الإدارة ما بتقدم طلبات.', "Admin accounts can't send requests."))
      return
    }

    undo.start(() => void (async () => {
    setSubmitting(true)
    try {
      if (approved) {
        const pkg = serverPkg(plan.id)
        if (!pkg) {
          notify(
            t('باقات المقاهي لسا مو مضافة بالنظام. تواصل معنا ومنفعّلها إلك.', "Café plans aren't set up yet. Contact us and we'll activate yours."),
            'error',
          )
          return
        }
        await subscriptionsApi.createForCafe(pkg.id)
        setDone('subscription')
        notify(t(`وصل طلب اشتراك باقة ${plan.label}!`, `Your ${plan.label} request was sent!`), 'success')
        return
      }

      if (!isValid) return
      /* الباكند بياخد بس: الاسم، الدوام، العنوان، الهاتف (+ وصف وصورة اختياريين). الباقة بتنختار بعد الموافقة */
      await cafeApplicationsApi.submit({
        name: form.cafeName.trim(),
        ...(form.notes.trim() ? { description: form.notes.trim().slice(0, 2000) } : {}),
        opens_at: form.opensAt,
        closes_at: form.closesAt,
        address: `${form.city}، ${form.address.trim()}`,
        phone: form.phone.trim(),
      })
      setDone('application')
      myApps.reload()
      notify(
        t('وصل طلبك! سيتواصل معك فريقنا خلال 24 ساعة.', 'Your request was sent! Our team will contact you within 24 hours.'),
        'success',
      )
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
    })())
  }

  const sendLabel = submitting
    ? t('جارٍ الإرسال...', 'Sending...')
    : approved
      ? t(`اشترك بباقة ${plan.label}`, `Subscribe to ${plan.label}`)
      : t('إرسال طلب تسجيل المقهى', 'Send café registration')
  const note = t(
    approved
      ? 'الإدارة بتراجع طلب الاشتراك وبتتواصل معك لتفعيله وتحديد ألعاب أول أسبوع.'
      : 'الخطوة 1: تسجيل المقهى والموافقة عليه من الإدارة. الخطوة 2: اختيار الباقة.',
    approved
      ? 'The team reviews the subscription and contacts you to activate it and pick the first week’s games.'
      : 'Step 1: register the café and get it approved. Step 2: choose a plan.',
  )

  return (
    <div className="b2b-section">
      {undo.dialog}
      {/* ── الباقتين ── */}
      <div className="b2b-plans">
        {CAFE_PLANS.map((p) => {
          const selected = p.id === planId
          const features = en ? p.featuresEn : p.featuresAr
          return (
            <article
              key={p.id}
              className={`b2b-plan-row${selected ? ' is-selected' : ''}`}
              onClick={() => setPlanId(p.id)}
            >
              <div className="b2b-plan-right">
                <div className="b2b-plan-top">
                  <span className="b2b-plan-tag">{t(p.tagAr, p.tagEn)}</span>
                  {selected ? (
                    <span className="b2b-chip b2b-chip--gold">✓ {t('الباقة المختارة حالياً', 'Currently selected')}</span>
                  ) : (
                    <button type="button" className="b2b-chip" onClick={(e) => { e.stopPropagation(); setPlanId(p.id) }}>
                      {t(`اضغط لاختيار باقة ${p.label}`, `Tap to choose ${p.label}`)}
                    </button>
                  )}
                </div>
                <h2 className="b2b-plan-name">
                  {t(`باقة ${p.label} (${gamesOf(p)} ألعاب بالأسبوع)`, `${p.label} plan (${gamesOf(p)} games a week)`)}
                </h2>
                <p className="b2b-plan-desc">{t(p.descAr, p.descEn)}</p>
                <ul className="b2b-plan-features">
                  {features.map((f, i) => (
                    <li key={i}>
                      <Star size={14} weight="fill" className="b2b-star" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="b2b-plan-left">
                <div className="b2b-plan-icons" aria-hidden="true" dir="ltr">{p.icons}</div>
                <div className="b2b-plan-price-wrap">
                  <span className="b2b-plan-price">{fmtPrice(priceOf(p))}</span>
                  <span className="b2b-plan-currency"> {t('ل.س', 'SYP')}</span>
                </div>
                <div className="b2b-plan-period">{t('شهرياً (تبديل أسبوعي)', 'Monthly (weekly swap)')}</div>
                <div className="b2b-plan-tiers-row">
                  {p.tiers.map((x) => (
                    <span key={x.tier} className="b2b-tier-chip">{t('فئة', 'Tier')} {x.tier}: {x.count}</span>
                  ))}
                </div>
                <button
                  type="button"
                  className={`b2b-plan-cta${selected ? ' is-selected' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (selected) scrollToForm()
                    else setPlanId(p.id)
                  }}
                >
                  {selected ? (
                    <>✓ {t(`المتابعة بالأسفل (${p.label})`, `Continue below (${p.label})`)}</>
                  ) : (
                    <>
                      {t(`اختيار باقة ${p.label}`, `Choose ${p.label}`)}
                      {en ? <ArrowRight size={14} weight="bold" /> : <ArrowLeft size={14} weight="bold" />}
                    </>
                  )}
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {/* ── نموذج الطلب ── */}
      <section className="b2b-form-panel" id="cafe-request" aria-labelledby="cafe-request-title">
        <div className="b2b-form-head">
          <div className="b2b-form-head-text">
            <div className="b2b-form-chosen">
              <span className="b2b-chip b2b-chip--gold">
                {t(`الباقة المختارة: ${plan.label} (${gamesOf(plan)} ألعاب/أسبوع)`, `Chosen plan: ${plan.label} (${gamesOf(plan)} games/week)`)}
              </span>
              <span className="b2b-form-price">{fmtPrice(priceOf(plan))} {t('ل.س / شهر', 'SYP / month')}</span>
            </div>
            <h2 id="cafe-request-title" className="b2b-form-title">
              {approved
                ? t(`اشتراك المقهى — باقة ${plan.label}`, `Café subscription — ${plan.label} plan`)
                : t('تسجيل مقهى جديد', 'Register your café')}
            </h2>
          </div>
          <div className="b2b-plan-toggle" role="radiogroup" aria-label={t('الباقة', 'Plan')}>
            {[...CAFE_PLANS].reverse().map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={p.id === planId}
                onClick={() => setPlanId(p.id)}
              >
                {p.label} ({gamesOf(p)} {t('ألعاب/أسبوع', 'games/week')})
              </button>
            ))}
          </div>
        </div>

        <p className="b2b-form-summary">
          <span>
            {t(`تشمل باقة ${plan.label} (${fmtPrice(priceOf(plan))} ل.س/شهر): ${plan.summaryAr}.`,
              `The ${plan.label} plan (${fmtPrice(priceOf(plan))} SYP/month) includes: ${plan.summaryEn}.`)}
          </span>
          <b>{t('أول خطوة: أسبوع تجربة قبل أي اتفاق', 'First step: a trial week before any agreement')}</b>
        </p>

        {done ? (
          <div className="b2b-form-success">
            <span className="b2b-form-success-icon">✅</span>
            {done === 'subscription' ? (
              <>
                <h3>{t(`وصل طلب اشتراك باقة ${plan.label}!`, `Your ${plan.label} request was sent!`)}</h3>
                <p>{t('الإدارة بتراجع الطلب وبتتواصل معك لتفعيله وتحديد ألعاب أول أسبوع.', 'The team reviews the request and contacts you to activate it and pick the first week’s games.')}</p>
              </>
            ) : (
              <>
                <h3>{t('وصل طلب مقهاك!', 'Your café request was sent!')}</h3>
                <p>
                  {note}{' '}
                  {t('بعد الموافقة على المقهى بترجع لهون وبتختار الباقة.',
                    'Once your café is approved, come back here to choose a plan.')}
                </p>
              </>
            )}
          </div>
        ) : pending && !approved ? (
          <div className="b2b-form-success">
            <span className="b2b-form-success-icon">⏳</span>
            <h3>{t(`طلب مقهى «${pending.name}» قيد المراجعة`, `Your café “${pending.name}” is under review`)}</h3>
            <p>{t('سيتواصل معك فريقنا خلال 24 ساعة. بعد الموافقة بترجع لهون وبتأكد طلب الباقة بضغطة.',
              'Our team will contact you within 24 hours. Once approved, come back here to confirm your plan in one tap.')}</p>
          </div>
        ) : approved ? (
          <form className="b2b-form" onSubmit={handleSubmit}>
            <p className="b2b-form-approved">
              ✅ {t(`مقهاك «${approved.name}» مسجّل عنا. اختار الباقة وابعت طلب الاشتراك.`,
                `Your café “${approved.name}” is registered. Choose a plan and send the request.`)}
            </p>
            <div className="b2b-form-foot">
              <p className="b2b-form-note">{note}</p>
              <button type="submit" className="b2b-submit-btn" disabled={submitting}>{sendLabel} 📩</button>
            </div>
          </form>
        ) : (
          <form className="b2b-form" onSubmit={handleSubmit}>
            {rejected && (
              <p className="b2b-form-note" role="alert">
                ❌ {t(`تم رفض طلبك السابق «${rejected.name}».`, `Your previous request “${rejected.name}” was rejected.`)}
                {rejected.rejection_reason && <> {t('السبب:', 'Reason:')} {rejected.rejection_reason}</>}
                {' '}{t('فيك تعدّل وتقدّم طلب جديد.', 'You can fix it and apply again.')}
              </p>
            )}
            <div className="b2b-form-row b2b-form-row--people">
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-name">{t('اسم المقهى أو النادي *', 'Café or club name *')}</label>
                <input
                  id="cafe-name" name="cafeName" value={form.cafeName} onChange={handleChange}
                  className="b2b-input" required
                  placeholder={t('مثال: مقهى الياسمين', 'e.g. Jasmine Café')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-phone">{t('رقم الموبايل / واتساب *', 'Mobile / WhatsApp *')}</label>
                <input
                  id="cafe-phone" name="phone" value={form.phone} onChange={handleChange}
                  className="b2b-input" required type="tel" inputMode="tel" dir="ltr"
                  placeholder="09XXXXXXXX"
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label">{t('المدينة *', 'City *')}</label>
                <CustomSelect
                  placeholder={t('اختر المدينة', 'Select city')}
                  value={form.city}
                  options={cities.map((c) => ({ label: c, value: c }))}
                  onChange={(v) => setForm((prev) => ({ ...prev, city: v }))}
                  ariaLabel={t('المدينة', 'City')}
                />
              </div>
            </div>

            <div className="b2b-form-row b2b-form-row--place">
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-address">{t('المنطقة / العنوان التفصيلي *', 'Area / full address *')}</label>
                <input
                  id="cafe-address" name="address" value={form.address} onChange={handleChange}
                  className="b2b-input" required
                  placeholder={t('الحي، الشارع، أقرب معلم', 'Neighbourhood, street, nearest landmark')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-opens">{t('بداية الدوام *', 'Opens at *')}</label>
                <input id="cafe-opens" name="opensAt" value={form.opensAt} onChange={handleChange} className="b2b-input" required type="time" dir="ltr" />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-closes">{t('نهاية الدوام *', 'Closes at *')}</label>
                <input id="cafe-closes" name="closesAt" value={form.closesAt} onChange={handleChange} className="b2b-input" required type="time" dir="ltr" />
              </div>
            </div>

            <div className="b2b-form-row b2b-form-row--extra">
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-notes">{t('وصف المقهى (اختياري)', 'About the café (optional)')}</label>
                <input
                  id="cafe-notes" name="notes" value={form.notes} onChange={handleChange}
                  className="b2b-input" maxLength={2000}
                  placeholder={t('مثال: مقهى ألعاب بـ 16 طاولة', 'e.g. a games café with 16 tables')}
                />
              </div>
            </div>

            <div className="b2b-form-foot">
              <p className="b2b-form-note">{note}</p>
              <button type="submit" className="b2b-submit-btn" disabled={submitting}>{sendLabel} 📩</button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}


