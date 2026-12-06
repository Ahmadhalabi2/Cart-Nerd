import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import DatePicker from '../../components/ui/DatePicker'
import { ErrorState, Loader, PageShell } from '../../components/ui/ui'
import { errorMessage } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { addressesApi, subscriptionsApi } from '../../lib/endpoints'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import {
  clearDraft, emptyWeeks, loadDraft, weekIds, WEEKS, type WeekPick,
} from '../../lib/subscriptionDraft'
import type { Address, Subscription } from '../../lib/types'
import { formatAddress } from '../Account/AddressForm'
import { WeeksPicker } from './WeeksPicker'
import './Subscriptions.css'

const dayStr = (d: Date) => d.toISOString().split('T')[0]
/** أقرب تاريخ أول توصيل مسموح: بعد 24 ساعة من التثبيت على الأقل، فبناخد بعد بكرا */
const minDelivery = () => dayStr(new Date(Date.now() + 2 * 86400000))

/**
 * تثبيت ألعاب الأسابيع الأربعة بعد موافقة الإدارة (APPROVED). بعد التفعيل الألعاب للعرض بس.
 * POST /subscriptions/:id/selections
 */
export default function SubscriptionSelect() {
  const { t } = usePreferences()
  usePageMeta(t('ألعاب اشتراكك', 'Your subscription games'), undefined, { noindex: true })
  const { id: idParam } = useParams()
  const id = Number(idParam)
  const subs = useAsync((signal) => subscriptionsApi.me(signal) as Promise<Subscription[]>, [])
  const sub = subs.data?.find((s) => s.id === id)

  return (
    <PageShell
      eyebrow={t('اشتراكي', 'My subscription')}
      title={t('ألعاب اشتراكك لـ 4 أسابيع', 'Your games for 4 weeks')}
      subtitle={sub ? `${sub.package_name} — ${t(`${sub.games_per_week} ألعاب بالأسبوع`, `${sub.games_per_week} games per week`)}` : undefined}
    >
      {subs.loading && !subs.data ? (
        <Loader />
      ) : subs.error ? (
        <ErrorState error={subs.error} onRetry={subs.reload} />
      ) : !sub ? (
        <NoticeBox text={t('ما لقينا هالاشتراك.', "We couldn't find this subscription.")} />
      ) : sub.status === 'APPROVED' ? (
        <Finalize sub={sub} />
      ) : sub.status === 'ACTIVE' ? (
        <NoticeBox text={t('ألعابك مثبّتة للأسابيع الأربعة. شوفها من «عرض ألعابي» بصفحة اشتراكاتي.', 'Your games are confirmed for the four weeks. See them with "View my games" in your subscriptions.')} />
      ) : sub.status === 'PENDING' ? (
        <NoticeBox text={t('طلبك لسا عند الإدارة. بعد الموافقة بتقدر تثبّت ألعابك من هون.', 'Your request is still with the team. Once approved you can confirm your games here.')} />
      ) : (
        <NoticeBox text={t('هالاشتراك ما عاد بيقبل اختيار ألعاب.', 'This subscription no longer accepts game selection.')} />
      )}
    </PageShell>
  )
}

function NoticeBox({ text }: { text: string }) {
  const { t } = usePreferences()
  return (
    <div className="subs-step-card">
      <p className="subs-step-desc">{text}</p>
      <Link className="subs-btn-primary" to="/account?tab=subscriptions">{t('رجوع لاشتراكاتي', 'Back to my subscriptions')}</Link>
    </div>
  )
}

/* ── APPROVED: اختيار 4 أسابيع + موعد وعنوان ثم تثبيت ── */
function Finalize({ sub }: { sub: Subscription }) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const undo = useUndoSend()
  const quota = { gamesPerWeek: sub.games_per_week, maxC: sub.max_c_games }
  const needsAddress = sub.package_kind === 'B2C'
  const min = minDelivery()

  const draft = loadDraft(sub.id)
  const [weeks, setWeeks] = useState<WeekPick[]>(() => draft?.weeks ?? emptyWeeks())
  const [step, setStep] = useState<'games' | 'details'>('games')
  const [date, setDate] = useState(() => (draft?.deliveryDate && draft.deliveryDate >= min ? draft.deliveryDate : ''))
  const [address, setAddress] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const catalog = useAsync((signal) => subscriptionsApi.catalog(signal), [])
  const saved = useAsync((signal) => (needsAddress ? (addressesApi.list(signal) as Promise<Address[]>) : Promise.resolve([] as Address[])), [needsAddress])
  useEffect(() => {
    if (!address && saved.data?.[0]) setAddress(formatAddress(saved.data[0]))
  }, [saved.data, address])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [step])

  const deadline = sub.selection_deadline_at ? formatDate(sub.selection_deadline_at) : null
  const ready = !!date && (!needsAddress || address.trim().length >= 5)

  async function send() {
    setSubmitting(true)
    try {
      await subscriptionsApi.finalize(sub.id, {
        first_delivery_at: `${date}T10:00:00+03:00`,
        ...(needsAddress ? { address: address.trim() } : {}),
        weeks: WEEKS.map((n, i) => ({
          week_number: n,
          games: weekIds(weeks[i]).map((game_id) => ({ game_id, quantity: 1 })),
        })),
      })
      clearDraft(sub.id)
      notify(t('تم تثبيت ألعابك! أنشأنا طلبات التوصيل للأسابيع الأربعة 🎉', 'Games confirmed! Your four weekly deliveries were created 🎉'), 'success')
      navigate('/account?tab=subscriptions', { replace: true })
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (isAdmin) return <NoticeBox text={t('حسابات الإدارة ما بتشترك.', "Admin accounts can't subscribe.")} />

  return (
    <>
      {undo.dialog}
      {deadline && (
        <p className="wk-hint" style={{ marginBottom: 'var(--space-4)' }}>
          {t(`ثبّت ألعابك قبل ${deadline}، وإلا بيتلغى الاشتراك ويرجع إلك المبلغ.`, `Confirm your games before ${deadline}, or the subscription is cancelled and refunded.`)}
        </p>
      )}
      {step === 'games' ? (
        <WeeksPicker
          quota={quota}
          weeks={weeks}
          setWeeks={setWeeks}
          catalog={catalog.data ?? null}
          catalogLoading={catalog.loading}
          catalogError={catalog.error}
          onRetry={catalog.reload}
          backLabel={t('رجوع لاشتراكاتي', 'Back to my subscriptions')}
          onBack={() => navigate('/account?tab=subscriptions')}
          doneLabel={t('التالي: موعد التوصيل', 'Next: delivery')}
          onDone={() => setStep('details')}
        />
      ) : (
        <div className="subs-step-card">
          <h2 className="subs-step-title">{t('موعد أول توصيل', 'First delivery')}</h2>
          <p className="subs-step-desc">
            {t('بتوصلك الأسابيع الأربعة بنفس اليوم من كل أسبوع. التوصيل مجاني.', 'The four weeks arrive on the same weekday. Delivery is free.')}
          </p>
          <div className="subs-step-field">
            <label className="subs-step-label">{t('تاريخ أول توصيل', 'First delivery date')}</label>
            <DatePicker value={date} onChange={setDate} min={min} placeholder={t('اختر تاريخ', 'Pick a date')} />
          </div>
          {needsAddress && (
            <label className="ui-field">
              <span>{t('عنوان التوصيل *', 'Delivery address *')}</span>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} autoComplete="street-address" />
            </label>
          )}
          <div className="subs-step-actions">
            <button type="button" className="subs-btn-ghost" onClick={() => setStep('games')}>
              {t('رجوع للألعاب', 'Back to games')}
            </button>
            <button type="button" className="subs-btn-primary" disabled={!ready || submitting} onClick={() => undo.start(() => void send())}>
              {submitting ? t('جارٍ التثبيت…', 'Confirming…') : t('تثبيت الألعاب وتفعيل الاشتراك', 'Confirm games & activate')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
