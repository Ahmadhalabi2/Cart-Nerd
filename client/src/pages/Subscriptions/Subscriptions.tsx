import React, { useState } from 'react'
import { ArrowLeft, CheckCircle, Sparkle } from '@phosphor-icons/react'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useSearchParams } from 'react-router-dom'
import { useAsync } from '../../lib/useAsync'
import { packagesApi } from '../../lib/endpoints'
import { TIER_COLORS, TIER_TEXT } from './GamePicker'
import './Subscriptions.css'
import { useScrollTop } from '../../lib/useScrollTop'
import { B2C_PLANS, packageToPlan, type Plan, type TabId } from './subscriptionPlans'
import { B2BSection } from './SubscriptionsB2B'
import { SubscriptionWizard } from './SubscriptionWizard'




export default function Subscriptions() {
  const { t } = usePreferences()
  usePageMeta(
    t('اشتراكات كرت ونرد', 'Kart W Nard Subscriptions'),
    t('اشترك بباقة أسبوعية وتلاقي ألعاب جديدة عند بابك كل أسبوع.', 'Subscribe to a weekly plan and find new games at your door every week.'),
  )

  /* ?tab=b2b بيفتح تبويب المقاهي (مثلاً بعد ما يسجّل صاحب المقهى دخول) */
  const [tab, setTab] = useState<TabId>(() =>
    new URLSearchParams(window.location.search).get('tab') === 'b2b' ? 'b2b' : 'b2c')
  /* الباقة المختارة بالرابط (?plan=): زر الرجوع والتحديث بيشتغلوا */
  const [params, setParams] = useSearchParams()
  const planParam = params.get('plan')
  const setSelectedPlan = (plan: Plan | null) =>
    setParams((p) => {
      const next = new URLSearchParams(p)
      if (plan) next.set('plan', plan.id)
      else { next.delete('plan'); next.delete('step') }
      return next
    })

  /* باقات B2C الحقيقية من السيرفر */
  const b2cPackages = useAsync((signal) => packagesApi.list('B2C', signal), [])
  const b2cPlans = (b2cPackages.data ?? []).map(packageToPlan)

  /* B2C_PLANS الثابتة تُستعمل كـ fallback لحين تحميل السيرفر */
  const plans = b2cPlans.length > 0 ? b2cPlans : (b2cPackages.loading ? [] : B2C_PLANS)

  const selectedPlan = planParam ? plans.find((p) => p.id === planParam) ?? null : null
  useScrollTop(selectedPlan)

  if (selectedPlan) {
    return <SubscriptionWizard plan={selectedPlan} onBack={() => setSelectedPlan(null)} />
  }

  return (
    <div className="subs-page">
      <div className="subs-header">
        <p className="subs-eyebrow"><Sparkle size={13} weight="fill" /> {t('اشتراك واحد… وكل أسبوع جو جديد!', 'One subscription… a new vibe every week!')}</p>
        <h1 className="subs-title">{t('اشتراكات كرت ونرد', 'Kart W Nard Subscriptions')}</h1>
        <p className="subs-subtitle">{t('سواء كنت عم تدور على متعة أسبوعية لعيلتك وأصحابك، أو بدك ترفع مستوى مقهاك بمكتبة ألعاب متجددة.', 'Whether you want weekly fun for family and friends, or want to level up your café with a fresh game library.')}</p>
        <div className="subs-tabs">
          <button className={`subs-tab${tab === 'b2b' ? ' active' : ''}`} onClick={() => setTab('b2b')}>☕ {t('اشتراكات المقاهي (B2B)', 'Cafés (B2B)')}</button>
          <button className={`subs-tab${tab === 'b2c' ? ' active' : ''}`} onClick={() => setTab('b2c')}>👨‍👩‍👧 {t('اشتراكات الأفراد (B2C)', 'Individual (B2C)')}</button>
        </div>
      </div>

      {tab === 'b2b' ? (
        <B2BSection />
      ) : b2cPackages.loading && !b2cPackages.data ? (
        /* سكيلتون بسيط ريثما بتيجي الباقات */
        <div className="subs-plans">
          {[1, 2, 3].map((i) => (
            <div key={i} className="subs-plan" style={{ opacity: 0.4, pointerEvents: 'none', minHeight: 300 }} />
          ))}
        </div>
      ) : (
        <div className="subs-plans">
          {plans.map((plan: any) => (
            <PlanCard key={plan.id} plan={plan} onSelect={() => setSelectedPlan(plan)} />
          ))}
        </div>
      )}
    </div>
  )
}

function PlanCard({ plan, onSelect }: { plan: Plan; onSelect: () => void }) {
  const { t, language } = usePreferences()
  const features = language === 'en' ? plan.featuresEn : plan.featuresAr

  return (
    <div className={`subs-plan${plan.highlight ? ' highlight' : ''}`}>
      {plan.highlight && <div className="subs-plan-badge">{t(plan.highlightLabelAr!, plan.highlightLabelEn!)}</div>}
      <p className="subs-plan-tag">{t(plan.tagAr, plan.tagEn)}</p>
      <h2 className="subs-plan-name">{t(plan.nameAr, plan.nameEn)}</h2>
      <p className="subs-plan-price">
        <span className="subs-plan-amount">{plan.priceAr}</span>
        <span className="subs-plan-currency"> ل.س</span>
        <span className="subs-plan-period">/ {t('شهرياً', 'month')}</span>
      </p>
      <p className="subs-plan-desc">{t(plan.descAr, plan.descEn)}</p>
      <div className="subs-plan-tiers">
        <span className="subs-plan-tiers-label">{plan.tierLabel}</span>
        <div className="subs-plan-tiers-grid">
          {(['A', 'B', 'C'] as const).map((tier) => {
            const alloc = plan.tiers.find((x) => x.tier === tier)
            return (
              <div key={tier} className="subs-tier-item">
                <span className="subs-tier-badge" style={{ background: TIER_COLORS[tier], color: TIER_TEXT[tier] }}>{t('فئة', 'Tier')} {tier}</span>
                <span className="subs-tier-count">{t(`حتى ${alloc?.count ?? 0}`, `up to ${alloc?.count ?? 0}`)}</span>
              </div>
            )
          })}
        </div>
      </div>
      <ul className="subs-plan-features">
        {features.map((f, i) => (
          <li key={i}><CheckCircle size={15} weight="fill" className="subs-check" />{f}</li>
        ))}
      </ul>
      <button className="subs-plan-btn" onClick={onSelect}>
        {plan.highlight ? t('الباقة المختارة حالياً ✓', 'Currently selected ✓') : <>{t('اختار هالباقة', 'Choose this plan')} <ArrowLeft size={14} className="dir-flip" /></>}
      </button>
    </div>
  )
}

