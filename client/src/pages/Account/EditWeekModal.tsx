import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from '@phosphor-icons/react'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { ApiError, errorMessage } from '../../lib/api'
import { subscriptionsApi } from '../../lib/endpoints'
import { toggleInWeek, weekIds, type WeekPick } from '../../lib/subscriptionDraft'
import type { Subscription, SubscriptionCatalog } from '../../lib/types'
import { StepGames } from '../Subscriptions/GamePicker'
import '../Subscriptions/Subscriptions.css'
import './EditWeekModal.css'

/** أكواد رفض السيرفر لتعديل أسبوع → رسالة واضحة للزبون */
function rejectMessage(err: unknown, t: (ar: string, en: string) => string): { text: string; locked: boolean } {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'WEEK_EDIT_DEADLINE_PASSED':
        return { text: t('فات وقت التعديل: باقي 24 ساعة أو أقل على توصيل هالأسبوع.', 'Too late to edit: 24 hours or less remain before this week is delivered.'), locked: true }
      case 'DISPATCH_ALREADY_STARTED':
        return { text: t('طلب هالأسبوع صار بالطريق إليك، ما بينعدّل.', 'This week’s order is already on its way and can’t be edited.'), locked: true }
      case 'WEEK_ALREADY_DELIVERED':
        return { text: t('هالأسبوع انسلّم خلص، ما بينعدّل.', 'This week was already delivered and can’t be edited.'), locked: true }
      case 'SUBSCRIPTION_NOT_ACTIVE':
        return { text: t('الاشتراك ما عاد فعّال.', 'The subscription is no longer active.'), locked: true }
      case 'WEEKLY_GAME_QUANTITY_EXCEEDED':
        return { text: t('تجاوزت عدد ألعاب الأسبوع بباقتك.', 'You went over your plan’s weekly game count.'), locked: false }
      case 'TIER_C_QUANTITY_EXCEEDED':
        return { text: t('تجاوزت الحد المسموح من فئة C بباقتك.', 'You went over your plan’s tier C limit.'), locked: false }
    }
    if (err.status === 403) return { text: t('طلب هالأسبوع مقفول (ملغى أو ما عاد بينعدّل).', 'This week’s order is locked (cancelled or no longer editable).'), locked: true }
    if (err.status === 404) return { text: t('ما لقينا هالأسبوع.', "We couldn't find this week."), locked: true }
  }
  return { text: errorMessage(err), locked: false }
}

/**
 * تعديل ألعاب أسبوع واحد بعد التفعيل.
 * PATCH /subscriptions/:id/weeks/:n/selections بيستبدل كل ألعاب الأسبوع: منبعت القائمة الكاملة (لعبة وحدة على الأقل، بدون تكرار).
 */
export function EditWeekModal({
  sub, week, initial, catalog, catalogLoading, onClose, onSaved,
}: {
  sub: Subscription
  week: number
  initial: WeekPick
  catalog: SubscriptionCatalog | null
  catalogLoading: boolean
  onClose: () => void
  /** بعد الحفظ أو بعد رفض نهائي (لنحدّث القائمة) */
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const undo = useUndoSend()
  const quota = { gamesPerWeek: sub.games_per_week, maxC: sub.max_c_games }
  const [picked, setPicked] = useState<WeekPick>(initial)
  const [saving, setSaving] = useState(false)
  const count = weekIds(picked).length

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !undo.pending && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose, undo.pending])

  async function save() {
    setSaving(true)
    try {
      await subscriptionsApi.updateWeek(sub.id, week, weekIds(picked).map((game_id) => ({ game_id, quantity: 1 })))
      notify(t(`تم حفظ ألعاب الأسبوع ${week}.`, `Week ${week} games saved.`), 'success')
      onSaved()
      onClose()
    } catch (err) {
      const r = rejectMessage(err, t)
      notify(r.text, 'error')
      if (r.locked) {
        onSaved()
        onClose()
      }
    } finally {
      setSaving(false)
    }
  }

  return createPortal(
    <div className="ew-backdrop">
      {undo.dialog}
      <div className="ew-card" role="dialog" aria-modal="true" aria-labelledby="ew-title">
        <div className="ew-head">
          <h2 id="ew-title">{t(`تعديل ألعاب الأسبوع ${week}`, `Edit week ${week} games`)}</h2>
          <button type="button" className="ew-close" onClick={onClose} aria-label={t('إغلاق', 'Close')} disabled={saving}>
            <X size={18} weight="bold" />
          </button>
        </div>
        <p className="ew-note">
          {t(
            `بتقدر تختار من لعبة لحد ${sub.games_per_week} ألعاب. الاختيار الجديد بيستبدل ألعاب هالأسبوع كلها.`,
            `Pick from 1 up to ${sub.games_per_week} games. Your new pick replaces all of this week's games.`,
          )}
        </p>
        <StepGames
          plan={quota}
          selectedGames={picked}
          catalog={catalog}
          catalogLoading={catalogLoading}
          onToggle={(tier, id) => setPicked((w) => toggleInWeek(w, tier, id, quota))}
          footer={
            <>
              <button type="button" className="subs-btn-ghost" onClick={onClose} disabled={saving}>
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                className="subs-btn-primary"
                disabled={count < 1 || saving}
                onClick={() => undo.start(() => void save())}
              >
                {saving ? t('جارٍ الحفظ…', 'Saving…') : t(`حفظ (${count} / ${sub.games_per_week})`, `Save (${count} / ${sub.games_per_week})`)}
              </button>
            </>
          }
        />
      </div>
    </div>,
    document.body,
  )
}
