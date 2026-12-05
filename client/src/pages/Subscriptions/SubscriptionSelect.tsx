import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import DatePicker from '../../components/ui/DatePicker'
import { ErrorState, Loader, PageShell } from '../../components/ui/ui'
import { errorMessage } from '../../lib/api'
import { addressesApi, subscriptionsApi } from '../../lib/endpoints'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import {
  clearDraft, emptyWeeks, loadDraft, weekFromGames, weekIds, WEEKS, type WeekPick,
} from '../../lib/subscriptionDraft'
import type { Address, Subscription, SubscriptionSelections } from '../../lib/types'
import { formatAddress } from '../Account/AddressForm'
import { WeeksPicker } from './WeeksPicker'
import './Subscriptions.css'

const dayStr = (d: Date) => d.toISOString().split('T')[0]
/** أقرب تاريخ أول توصيل مسموح: بعد 24 ساعة من التثبيت على الأقل، فبناخد بعد بكرا */
const minDelivery = () => dayStr(new Date(Date.now() + 2 * 86400000))

/**
 * تثبيت ألعاب الأسابيع الأربعة بعد موافقة الإدارة (APPROVED)، أو تعديل أسبوع بعد التفعيل (ACTIVE).
 * POST /subscriptions/:id/selections  و  PATCH /subscriptions/:id/weeks/:n/selections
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
        <EditActive sub={sub} />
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

  const deadline = sub.selection_deadline_at ? new Date(sub.selection_deadline_at).toLocaleDateString() : null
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

/* ── ACTIVE: تعديل أسبوع بعد التفعيل (مسموح لحد 24 ساعة قبل التوصيل) ── */
function EditActive({ sub }: { sub: Subscription }) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const quota = { gamesPerWeek: sub.games_per_week, maxC: sub.max_c_games }
  const [weeks, setWeeks] = useState<WeekPick[] | null>(null)
  const [locked, setLocked] = useState<number[]>([])
  const [busy, setBusy] = useState<number | null>(null)
  const sel = useAsync((signal) => subscriptionsApi.selections(sub.id, signal) as Promise<SubscriptionSelections>, [sub.id])
  const catalog = useAsync((signal) => subscriptionsApi.catalog(signal), [])
  const navigate = useNavigate()

  useEffect(() => {
    if (!sel.data) return
    const byNum = new Map(sel.data.weeks.map((w) => [w.week_number, w]))
    setWeeks(WEEKS.map((n) => weekFromGames(byNum.get(n)?.games ?? [])))
    setLocked(
      WEEKS.filter((n) => {
        const w = byNum.get(n)
        if (!w) return true
        const started = w.order_status && ['DELIVERING', 'DELIVERED', 'COMPLETED'].includes(w.order_status)
        const soon = w.scheduled_delivery_at ? new Date(w.scheduled_delivery_at).getTime() - Date.now() < 24 * 3600 * 1000 : false
        return started || soon
      }),
    )
  }, [sel.data])

  if (sel.loading && !weeks) return <Loader />
  if (sel.error) return <ErrorState error={sel.error} onRetry={sel.reload} />
  if (!weeks) return null

  async function saveWeek(n: number) {
    if (!weeks) return
    const ids = weekIds(weeks[n - 1])
    if (ids.length < quota.gamesPerWeek) {
      notify(t(`لازم تختار ${quota.gamesPerWeek} ألعاب للأسبوع.`, `Pick ${quota.gamesPerWeek} games for the week.`), 'error')
      return
    }
    setBusy(n)
    try {
      await subscriptionsApi.updateWeek(sub.id, n, ids.map((game_id) => ({ game_id, quantity: 1 })))
      notify(t(`تم حفظ ألعاب الأسبوع ${n}.`, `Week ${n} games saved.`), 'success')
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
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
      doneLabel={t('تم', 'Done')}
      onDone={() => navigate('/account?tab=subscriptions')}
      lockedWeeks={locked}
      weekExtra={(n) =>
        locked.includes(n) ? null : (
          <button type="button" className="subs-btn-primary" disabled={busy === n} onClick={() => void saveWeek(n)}>
            {busy === n ? t('جارٍ الحفظ…', 'Saving…') : t(`حفظ الأسبوع ${n}`, `Save week ${n}`)}
          </button>
        )
      }
    />
  )
}
