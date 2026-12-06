import React, { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarCheck } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { packagesApi, subscriptionsApi } from '../../lib/endpoints'
import DatePicker from '../../components/ui/DatePicker'
import { WeeksPicker } from './WeeksPicker'
import { emptyWeeks, saveDraft, weekIds, type WeekPick } from '../../lib/subscriptionDraft'
import './Subscriptions.css'
import { useScrollTop } from '../../lib/useScrollTop'
import { type Plan } from './subscriptionPlans'


/* ══════════════════════════════════════════
   Wizard
══════════════════════════════════════════ */
export type WizardStep = 1 | 2 | 3 | 4

export function SubscriptionWizard({ plan, onBack }: { plan: Plan; onBack: () => void }) {
  const { t } = usePreferences()
  const [params, setParams] = useSearchParams()
  const [weeks, setWeeks] = useState<WeekPick[]>(emptyWeeks)
  /* الخطوة بالرابط (?step=): بعد تحديث الصفحة الاختيارات بتضيع، فبنرجع للخطوة 2 إذا ما في ألعاب */
  const urlStep = Number(params.get('step'))
  const hasPicks = weeks.some((w) => weekIds(w).length > 0)
  const step: WizardStep = urlStep === 3 || urlStep === 4 ? (hasPicks ? (urlStep as WizardStep) : 2) : 2
  const setStep = (n: WizardStep) =>
    setParams((p) => {
      const next = new URLSearchParams(p)
      next.set('step', String(n))
      return next
    })
  const [deliveryDate, setDeliveryDate] = useState('')
  const today = new Date().toISOString().split('T')[0]

  /* كتالوج الألعاب الحقيقي من السيرفر — يلزم تسجيل دخول */
  const catalogAsync = useAsync((signal) => subscriptionsApi.catalog(signal), [])
  /* الكتالوج: { A: [...], B: [...], C: [...] } — نرجع للثابت كـ fallback */
  const catalog = catalogAsync.data ?? null

  useScrollTop(step)

  const stepLabels = [
    t('1. اختيار الباقة', '1. Choose plan'),
    t('2. اختيار الألعاب', '2. Choose games'),
    t('3. موعد التوصيل', '3. Delivery date'),
    t('4. التأكيد', '4. Confirm'),
  ]

  return (
    <div className="subs-wizard-page">
      <div className="subs-wizard-header">
        <div className="subs-wizard-title-wrap">
          <span className="subs-wizard-eyebrow">{t('تخصيص اشتراكك', 'Customize your subscription')}</span>
          <h1 className="subs-wizard-title">{t(`جهّز صندوقك لـ "${plan.nameAr}"`, `Set up your "${plan.nameEn}" box`)}</h1>
        </div>
        <div className="subs-wizard-steps">
          {stepLabels.map((label, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span className="subs-wizard-step-sep">←</span>}
              <span
                className={`subs-wizard-step${step === i + 1 ? ' active' : step > i + 1 ? ' done' : ''}${i === 0 ? ' plan-step' : ''}`}
                onClick={() => i === 0 && onBack()}
                style={i === 0 ? { cursor: 'pointer' } : {}}
              >
                {label}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {step === 2 && (
        <WeeksPicker
          quota={plan}
          weeks={weeks}
          setWeeks={setWeeks}
          catalog={catalog}
          catalogLoading={catalogAsync.loading}
          catalogError={catalogAsync.error}
          onRetry={catalogAsync.reload}
          backLabel={t('رجوع لاختيار الباقة', 'Back to plan selection')}
          onBack={onBack}
          doneLabel={t('التالي: تحديد موعد التوصيل', 'Next: Set delivery date')}
          onDone={() => setStep(3)}
        />
      )}
      {step === 3 && (
        <StepDelivery deliveryDate={deliveryDate} setDeliveryDate={setDeliveryDate} today={today}
          onNext={() => setStep(4)} onBack={() => setStep(2)} />
      )}
      {step === 4 && (
        <StepConfirm plan={plan} weeks={weeks} deliveryDate={deliveryDate} catalog={catalog} onBack={() => setStep(3)} />
      )}
    </div>
  )
}

/* ── خطوة ٢: موعد التوصيل ── */
export function StepDelivery({ deliveryDate, setDeliveryDate, today, onNext, onBack }: {
  deliveryDate: string; setDeliveryDate: (d: string) => void
  today: string; onNext: () => void; onBack: () => void
}) {
  const { t } = usePreferences()
  return (
    <div className="subs-step-card">
      <h2 className="subs-step-title">{t('إيمتى بتحب يوصلك أول صندوق؟', 'When do you want your first box?')}</h2>
      <p className="subs-step-desc">{t('التوصيل مجاني لكل المشتركين. وفيك تبدّل ألعابك أسبوعياً قبل 24 ساعة من موعد التوصيل.', 'Free delivery for all subscribers. Swap weekly up to 24h before delivery.')}</p>
      <div className="subs-step-field">
        <label className="subs-step-label"><CalendarCheck size={15} weight="duotone" />{t('تاريخ أول توصيل', 'First delivery date')}</label>
        <DatePicker value={deliveryDate} onChange={setDeliveryDate} min={today} placeholder={t('اختر تاريخ', 'Pick a date')} />
      </div>
      <div className="subs-step-actions">
        <button className="subs-btn-ghost" onClick={onBack}>
          <ArrowRight size={14} className="dir-flip" /> {t('رجوع للألعاب', 'Back to games')}
        </button>
        <button className="subs-btn-primary" onClick={onNext} disabled={!deliveryDate}>
          {t('التالي: مراجعة وتأكيد', 'Next: Review & confirm')} <ArrowLeft size={14} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}

/* ── خطوة ٣: التأكيد ── */
export function StepConfirm({ plan, weeks, deliveryDate, catalog, onBack }: {
  plan: Plan; weeks: WeekPick[]
  deliveryDate: string
  catalog: import('../../lib/types').SubscriptionCatalog | null
  onBack: () => void
}) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  /* نجمع كل ألعاب الكتالوج في قائمة واحدة للبحث */
  const allCatalogGames = catalog
    ? [...catalog.A, ...catalog.B, ...catalog.C]
    : null

  /* ألعاب كل أسبوع مع بيانات الفئة */
  const chosenByWeek = weeks.map((w) =>
    (['A', 'B', 'C'] as const).flatMap((tier) =>
      w[tier].map((id) => {
        const g = allCatalogGames?.find((x) => x.id === id)
        return g ? { id, name: g.name, tier } : null
      }),
    ).filter((x): x is { id: number; name: string; tier: 'A' | 'B' | 'C' } => x !== null),
  )

  /* إرسال حقيقي للباك إند: POST /subscriptions — منطابق الباقة المعروضة
     بباقة B2C من السيرفر حسب عدد الألعاب بالأسبوع (٢ / ٣ / ٥) */
  const undo = useUndoSend()

  async function handleConfirm() {
    if (!user) {
      notify(t('سجّل دخول أولاً لتأكيد الاشتراك.', 'Log in first to confirm your subscription.'))
      navigate('/login?next=/subscriptions')
      return
    }
    if (isAdmin) {
      notify(t('حسابات الإدارة ما بتشترك.', "Admin accounts can't subscribe."))
      return
    }

    undo.start(() => void (async () => {
    setSubmitting(true)
    try {
      const serverPackages = await packagesApi.list('B2C')
      const weeklyCount = plan.gamesPerWeek
      /* نحاول المطابقة بالاسم أولاً (لو الباقة جاية من السيرفر)، ثم بعدد الألعاب */
      const match =
        serverPackages.find((p: any) => p.name === plan.id) ??
        serverPackages.find((p: any) => p.games_per_week === weeklyCount && p.max_c_games === plan.maxC) ??
        serverPackages.find((p: any) => p.games_per_week === weeklyCount)

      if (!match) {
        notify(t('ما لقينا باقة مطابقة على السيرفر، تواصل مع الإدارة.', 'No matching plan found on the server — contact the admin.'), 'error')
        return
      }

      const created = await subscriptionsApi.create(match.id)
      /* الاختيارات بتنحفظ بالجهاز؛ لما الإدارة توافق بتثبّتها بضغطة وحدة */
      saveDraft(created.id, { weeks, deliveryDate })
      notify(
        t(
          `تم تسجيل اشتراكك (طلب #${created.id})! بعد ما توافق عليه الإدارة، ثبّت ألعاب الأسابيع الأربعة من «اشتراكاتي».`,
          `Your subscription is registered (request #${created.id})! Once our team approves it, confirm your four weeks of games from "My subscriptions".`,
        ),
        'success',
      )
      navigate('/account?tab=subscriptions')
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
    })())
  }

  return (
    <div className="subs-step-card subs-step-card--wide">
      {undo.dialog}
      <h2 className="subs-step-title">{t('ملخص اشتراكك الأسبوعي', 'Your weekly subscription summary')}</h2>

      <div className="subs-confirm-card">
        {/* شبكة المعلومات */}
        <div className="subs-confirm-grid">
          {/* الباقة */}
          <div className="subs-confirm-cell">
            <span className="subs-confirm-label">{t('الباقة المختارة:', 'Selected plan:')}</span>
            <span className="subs-confirm-val subs-confirm-val--bold">{t(plan.nameAr, plan.nameEn)}</span>
          </div>
          {/* تاريخ أول توصيل */}
          <div className="subs-confirm-cell">
            <span className="subs-confirm-label">{t('تاريخ أول توصيل:', 'First delivery date:')}</span>
            <span className="subs-confirm-val">{deliveryDate}</span>
          </div>
          {/* طريقة الدفع */}
          <div className="subs-confirm-cell">
            <span className="subs-confirm-label">{t('طريقة الدفع:', 'Payment method:')}</span>
            <span className="subs-confirm-val subs-confirm-val--bold">{t('الدفع كاش عند أول توصيل', 'Cash on first delivery')}</span>
          </div>
          {/* الألعاب: 4 أسابيع */}
          <div className="subs-confirm-cell subs-confirm-cell--full">
            <span className="subs-confirm-label">{t('ألعابك للأسابيع الأربعة:', 'Your games for the four weeks:')}</span>
            <div className="wk-weeks-summary">
              {chosenByWeek.map((games, i) => (
                <div key={i}>
                  <b>{t(`الأسبوع ${i + 1}`, `Week ${i + 1}`)}</b>
                  <div className="subs-confirm-games">
                    {games.map((game) => (
                      <span key={game.id} className={`subs-confirm-chip subs-confirm-chip--${game.tier.toLowerCase()}`}>
                        {game.tier === 'A' ? '🎲' : game.tier === 'B' ? '🃏' : '♟️'} {game.name}
                        <span className="subs-confirm-chip-tier">{t(`(فئة ${game.tier})`, `(Tier ${game.tier})`)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* صف السعر */}
        <div className="subs-confirm-price-row">
          <span className="subs-confirm-price-label">{t('قيمة الاشتراك الشهري:', 'Monthly subscription value:')}</span>
          <span className="subs-confirm-price-val">{plan.priceAr} ل.س</span>
        </div>
      </div>
      {/* موافقة الشروط */}
      <label className="subs-confirm-terms">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="subs-confirm-terms-check"
        />
        <span>{t('أوافق على شروط الاشتراك الأسبوعي والحفاظ على نظافة وسلامة قطع الألعاب.', 'I agree to the weekly subscription terms and to keep game pieces clean and safe.')}</span>
      </label>

      {/* أزرار */}
      <div className="subs-step-actions">
        <button className="subs-btn-ghost" onClick={onBack}>
          <ArrowRight size={14} className="dir-flip" /> {t('رجوع', 'Back')}
        </button>
        <button className="subs-btn-primary" onClick={handleConfirm} disabled={!agreed || submitting}>
          {submitting ? t('جارٍ الإرسال...', 'Submitting...') : t('تأكيد وتفعيل الاشتراك', 'Confirm & activate subscription')} <ArrowLeft size={14} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}


