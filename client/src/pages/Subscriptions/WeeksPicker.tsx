import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Copy } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { toggleInWeek, weekIds, type WeekPick } from '../../lib/subscriptionDraft'
import type { SubscriptionCatalog } from '../../lib/types'
import { StepGames } from './GamePicker'

/**
 * اختيار ألعاب 4 أسابيع: تبويبات للأسابيع، وكل أسبوع إلو حصته (games_per_week وحد فئة C).
 * بيستعمله الـ wizard قبل الطلب، وصفحة تثبيت الألعاب بعد موافقة الإدارة.
 */
export function WeeksPicker({
  quota, weeks, setWeeks, catalog, catalogLoading, catalogError, onRetry,
  backLabel, onBack, doneLabel, onDone, doneDisabled, weekExtra, lockedWeeks,
}: {
  quota: { gamesPerWeek: number; maxC: number }
  weeks: WeekPick[]
  setWeeks: (w: WeekPick[]) => void
  catalog: SubscriptionCatalog | null
  catalogLoading: boolean
  catalogError?: unknown
  onRetry?: () => void
  backLabel: string
  onBack: () => void
  doneLabel: string
  onDone: () => void
  doneDisabled?: boolean
  /** زر إضافي تحت كل أسبوع (مثلاً «حفظ تعديل هذا الأسبوع») */
  weekExtra?: (week: number) => ReactNode
  /** أسابيع ما بينفع تعديلها (انشحنت أو قربت) */
  lockedWeeks?: number[]
}) {
  const { t } = usePreferences()
  const [active, setActive] = useState(0)
  const full = (i: number) => weekIds(weeks[i]).length >= quota.gamesPerWeek
  const allFull = weeks.every((_, i) => full(i))
  const isLast = active === weeks.length - 1
  const locked = lockedWeeks?.includes(active + 1) ?? false

  function copyToAll() {
    setWeeks(weeks.map(() => ({ A: [...weeks[active].A], B: [...weeks[active].B], C: [...weeks[active].C] })))
  }

  return (
    <div className="wk-picker">
      <div className="wk-tabs" role="tablist" aria-label={t('أسابيع الاشتراك', 'Subscription weeks')}>
        {weeks.map((w, i) => {
          const n = weekIds(w).length
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              className={`wk-tab${i === active ? ' active' : ''}${full(i) ? ' done' : ''}`}
              onClick={() => setActive(i)}
            >
              <span className="wk-tab-name">{t(`الأسبوع ${i + 1}`, `Week ${i + 1}`)}</span>
              <span className="wk-tab-count">{full(i) ? '✓' : `${n}/${quota.gamesPerWeek}`}</span>
            </button>
          )
        })}
      </div>

      <div className="wk-bar">
        <p className="wk-title">
          {t(`اختار ألعاب الأسبوع ${active + 1} من 4`, `Choose the games for week ${active + 1} of 4`)}
        </p>
        {full(active) && !locked && (
          <button type="button" className="wk-copy" onClick={copyToAll}>
            <Copy size={14} aria-hidden="true" /> {t('استخدم نفس الألعاب لكل الأسابيع', 'Use these games for all weeks')}
          </button>
        )}
      </div>
      {locked && (
        <p className="wk-locked">{t('هالأسبوع ما بينعدّل (قرب موعد توصيله أو انشحن).', "This week can't be edited (delivery is close or already shipped).")}</p>
      )}

      <div className={locked ? 'wk-locked-grid' : undefined}>
        <StepGames
          plan={quota}
          selectedGames={weeks[active]}
          catalog={catalog}
          catalogLoading={catalogLoading}
          catalogError={catalogError}
          onRetry={onRetry}
          onToggle={(tier, id) => {
            if (locked) return
            setWeeks(weeks.map((w, i) => (i === active ? toggleInWeek(w, tier, id, quota) : w)))
          }}
          footer={
            <>
              <button
                type="button"
                className="subs-btn-ghost"
                onClick={() => (active === 0 ? onBack() : setActive(active - 1))}
              >
                <ArrowRight size={14} className="dir-flip" /> {active === 0 ? backLabel : t('الأسبوع السابق', 'Previous week')}
              </button>
              {weekExtra?.(active + 1)}
              {isLast ? (
                <button type="button" className="subs-btn-primary" onClick={onDone} disabled={!allFull || doneDisabled}>
                  {doneLabel} <ArrowLeft size={14} className="dir-flip" />
                </button>
              ) : (
                <button type="button" className="subs-btn-primary" onClick={() => setActive(active + 1)} disabled={!full(active)}>
                  {t(`التالي: الأسبوع ${active + 2}`, `Next: week ${active + 2}`)} <ArrowLeft size={14} className="dir-flip" />
                </button>
              )}
            </>
          }
        />
      </div>
      {isLast && !allFull && (
        <p className="wk-hint">{t('كمّل اختيار كل الأسابيع (التبويبات فوق) لتكمل.', 'Complete every week (tabs above) to continue.')}</p>
      )}
    </div>
  )
}
