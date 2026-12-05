import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { X } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { errorMessage } from '../../lib/api'
import { adminSubscriptionsApi } from '../../lib/endpoints'
import { formatDate } from '../../lib/format'
import { TIER_COLORS, TIER_TEXT } from '../Subscriptions/GamePicker'
import './AdminSubscriptionWeeks.css'

interface WeekGame { game_id: number; name: string; quantity: number; subscription_tier?: 'A' | 'B' | 'C' | null }
interface Week {
  week_number: number
  order_id: number | null
  order_status: string | null
  scheduled_delivery_at: string | null
  games: WeekGame[]
}
interface Detail { id: number; customer_name?: string | null; package_name?: string | null; weeks?: Week[] }

/** ألعاب أسابيع اشتراك واحد (للأدمن) */
export default function AdminSubscriptionWeeks({ id, onClose }: { id: number; onClose: () => void }) {
  const { t } = usePreferences()
  const [detail, setDetail] = useState<Detail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    adminSubscriptionsApi.get(id, ctrl.signal)
      .then((d) => setDetail(d as Detail))
      .catch((e) => { if (!ctrl.signal.aborted) setError(errorMessage(e)) })
    return () => ctrl.abort()
  }, [id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="asw-backdrop" onClick={onClose}>
      <div className="asw-modal" role="dialog" aria-modal="true" aria-label={t('ألعاب الأسابيع', 'Weekly games')} onClick={(e) => e.stopPropagation()}>
        <header className="asw-head">
          <h2>{t('ألعاب الأسابيع', 'Weekly games')} · #{id}</h2>
          <button type="button" className="asw-close" onClick={onClose} aria-label={t('إغلاق', 'Close')}><X size={18} /></button>
        </header>
        {error ? (
          <p className="asw-note">{error}</p>
        ) : !detail ? (
          <p className="asw-note">{t('جاري التحميل...', 'Loading...')}</p>
        ) : !detail.weeks?.length ? (
          <p className="asw-note">{t('الزبون لسا ما اختار الألعاب.', 'The customer has not picked games yet.')}</p>
        ) : (
          <div className="asw-weeks">
            {detail.weeks.map((w) => (
              <section key={w.week_number} className="asw-week">
                <div className="asw-week-head">
                  <b>{t('الأسبوع', 'Week')} {w.week_number}</b>
                  {w.scheduled_delivery_at && <span>{formatDate(w.scheduled_delivery_at)}</span>}
                  {w.order_id != null && (
                    <Link to={`/admin/orders/${w.order_id}`} className="asw-order">
                      {t('طلب', 'Order')} #{w.order_id}{w.order_status ? ` · ${w.order_status}` : ''}
                    </Link>
                  )}
                </div>
                <ul className="asw-games">
                  {w.games.map((g) => (
                    <li key={g.game_id}>
                      <span>{g.name}{g.quantity > 1 ? ` ×${g.quantity}` : ''}</span>
                      {g.subscription_tier && (
                        <span className="subs-tier-badge" style={{ background: TIER_COLORS[g.subscription_tier], color: TIER_TEXT[g.subscription_tier] }}>{g.subscription_tier}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
