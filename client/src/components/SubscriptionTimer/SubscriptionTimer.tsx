import { useEffect, useState } from 'react'
import { usePreferences } from '../../context/PreferencesContext'
import { formatDate } from '../../lib/format'
import { timerState, type subscriptionPeriod } from '../../lib/subscriptionPeriod'
import './SubscriptionTimer.css'

type Period = NonNullable<ReturnType<typeof subscriptionPeriod>>

const pad = (n: number) => String(n).padStart(2, '0')

/** مؤقت تنازلي لمدة الاشتراك: أيام · ساعات · دقائق · ثواني، بيتحدّث كل ثانية */
export function SubscriptionTimer({ period }: { period: Period }) {
  const { t } = usePreferences()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (period.ended) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [period.ended])

  const r = timerState(period, now)
  const ended = period.ended || (r.started && r.done)
  const progress = Math.min(1, Math.max(0, (now - period.startMs) / (period.endMs - period.startMs)))
  const units: [string, string, number][] = [
    [t('يوم', 'Days'), 'd', r.days],
    [t('ساعة', 'Hours'), 'h', r.hours],
    [t('دقيقة', 'Min'), 'm', r.minutes],
    [t('ثانية', 'Sec'), 's', r.seconds],
  ]

  return (
    <div className={`sub-timer${ended ? ' is-ended' : ''}`}>
      <p className="sub-timer-title">
        {ended
          ? t('انتهت مدة الاشتراك', 'Subscription period ended')
          : !r.started
          ? t(`مدة الاشتراك (بتبدأ بتاريخ ${formatDate(period.start)})`, `Subscription length (starts ${formatDate(period.start)})`)
          : t('الوقت المتبقي على انتهاء الاشتراك', 'Time left until the subscription ends')}
      </p>
      {/* قارئ الشاشة بياخد نص ثابت (بيتغيّر مرة باليوم) مو الثواني */}
      <span className="sr-only">
        {t(`باقي ${r.days} يوم، وينتهي بتاريخ ${formatDate(period.end)}`, `${r.days} days left, ends ${formatDate(period.end)}`)}
      </span>
      <div className="sub-timer-boxes" aria-hidden="true">
        {units.map(([label, key, value]) => (
          <div key={key} className="sub-timer-box">
            <b>{pad(value)}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="sub-timer-bar" aria-hidden="true">
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <p className="sub-timer-end">{t(`ينتهي بتاريخ ${formatDate(period.end)}`, `Ends on ${formatDate(period.end)}`)}</p>
    </div>
  )
}
