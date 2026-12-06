import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, XCircle } from '@phosphor-icons/react'
import { ErrorState, PageShell } from '../../components/ui/ui'
import { OrderSkeleton } from '../../components/ui/Skeleton'
import { ordersApi } from '../../lib/endpoints'
import { useAsync } from '../../lib/useAsync'
import OrderView from './OrderView'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import type { Order } from '../../lib/types'

export default function OrderDetails() {
  const { t } = usePreferences()
  usePageMeta(t('تفاصيل الطلب', 'Order details'), undefined, { noindex: true })
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useAsync((signal) => ordersApi.get(id, signal), [id])

  return (
    <PageShell
      eyebrow={t('طلباتي', 'My orders')}
      title={t(`الطلب #${id}`, `Order #${id}`)}
      actions={<Link className="ui-btn ui-btn--ghost" to="/orders"><ArrowRight size={15} className="dir-flip" /> {t('كل الطلبات', 'All orders')}</Link>}
    >
      {loading && !data ? <OrderSkeleton /> : error ? <ErrorState error={error} onRetry={reload} /> : data ? (
        <OrderView order={data} summaryActions={<CancelOrderButton order={data} onCancelled={reload} />} />
      ) : null}
    </PageShell>
  )
}

/** الزبون بيلغي طلبه بس وهو «قيد المراجعة»، وما يكون من اشتراك (هيداك بينلغى مع الاشتراك) */
function CancelOrderButton({ order, onCancelled }: { order: Order; onCancelled: () => void }) {
  const { t } = usePreferences()
  const confirm = useConfirm()
  const { notify } = useToast()
  const [busy, setBusy] = useState(false)
  if (order.status !== 'PENDING' || order.subscription_id) return null

  async function cancel() {
    const ok = await confirm({
      title: t(`إلغاء الطلب #${order.id}؟`, `Cancel order #${order.id}?`),
      message: t(
        'الطلب لسا قيد المراجعة، فبينلغى كامل وما بتندفع عليه شي. إذا استعملت كوبون، برجعلك.',
        "It's still under review, so it's cancelled in full and you pay nothing. A coupon you used comes back to you.",
      ),
      confirmLabel: t('إلغاء الطلب', 'Cancel order'),
      cancelLabel: t('خليه', 'Keep it'),
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await ordersApi.cancel(order.id)
      notify(t(`انلغى الطلب #${order.id}`, `Order #${order.id} cancelled`))
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setBusy(false)
      onCancelled()
    }
  }

  return (
    <button type="button" className="ui-btn ui-btn--danger ord-cancel" disabled={busy} onClick={() => void cancel()}>
      <XCircle size={16} /> {busy ? t('عم نلغي…', 'Cancelling…') : t('إلغاء الطلب', 'Cancel order')}
    </button>
  )
}
