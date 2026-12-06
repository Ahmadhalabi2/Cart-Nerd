import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CaretRight, Package, XCircle } from '@phosphor-icons/react'
import { ErrorState, PageShell } from '../../components/ui/ui'
import { OrderSkeleton } from '../../components/ui/Skeleton'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { ApiError, errorMessage } from '../../lib/api'
import { adminOrdersApi, adminReturnInspectionsApi, invalidate } from '../../lib/endpoints'
import { ITEM_STATUS_FLOW, ITEM_STATUS_LABEL, STATUS_TONE } from '../../lib/format'
import CustomSelect, { type SelectTone } from '../../components/CustomSelect/CustomSelect'
import type { Order, OrderItem, OrderItemStatus } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import OrderView from '../Orders/OrderView'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import AdminNav from './AdminNav'

export default function AdminOrderDetails() {
  const { t } = usePreferences()
  usePageMeta(t('تفاصيل الطلب: إدارة', 'Order details: Admin'), undefined, { noindex: true })
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useAsync((signal) => adminOrdersApi.get(id, signal), [id])

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={t(`الطلب #${id}`, `Order #${id}`)}
      subtitle={data ? t(`المستخدم #${data.user_id}`, `User #${data.user_id}`) : undefined}
      actions={<Link className="ui-btn ui-btn--ghost" to="/admin/orders"><CaretRight size={15} className="dir-flip" /> {t('كل الطلبات', 'All orders')}</Link>}
    >
      <AdminNav />
      {loading && !data ? (
        <OrderSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <OrderView order={data} summaryActions={<AdminCancelOrder order={data} onCancelled={reload} />} renderItemActions={(item) =>
            /* الملغي ما إلو خطوة جاية */
            item.status === 'CANCELLED' ? null :
            /* إيجار تم تسليمه: بينتهي بفحص الإرجاع بدل «مكتمل» (السيرفر بيطلب الفحص قبل الإكمال) */
            item.item_type === 'RENTAL' && item.status === 'DELIVERED' ? (
              <ReturnInspection key={item.status} orderId={data.id} item={item} onCompleted={reload} />
            ) : (
              <ItemStatusEditor key={item.status} orderId={data.id} item={item} onUpdated={reload} />
            )
          } />
      ) : null}
    </PageShell>
  )
}

/** الإدارة بتلغي الطلب كامل قبل ما يطلع للتوصيل (كل عناصره قيد المراجعة أو مؤكدة أو قيد التجهيز).
 *  المخزون ما بيتحرّك قبل التوصيل، فما في شي يرجع؛ الكوبون المستعمل برجع للزبون. */
const ADMIN_CANCELLABLE: readonly OrderItemStatus[] = ['PENDING', 'CONFIRMED', 'PREPARING']

function AdminCancelOrder({ order, onCancelled }: { order: Order; onCancelled: () => void }) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  if (order.status === 'CANCELLED' || order.subscription_id) return null
  if (!order.items.every((i) => ADMIN_CANCELLABLE.includes(i.status))) return null

  async function cancel() {
    const ok = await confirm({
      title: t(`إلغاء الطلب #${order.id}؟`, `Cancel order #${order.id}?`),
      message: t(
        'كل عناصره بتصير «ملغي» وما فيك ترجع عنها. المخزون ما بيتغيّر، والكوبون المستعمل برجع للزبون.',
        "Every item becomes “Cancelled”, and this can't be undone. Stock doesn't change; a used coupon goes back to the customer.",
      ),
      confirmLabel: t('إلغاء الطلب', 'Cancel order'),
      cancelLabel: t('رجوع', 'Back'),
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await adminOrdersApi.cancel(order.id)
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

/** السيرفر بيسمح بالتقدّم للأمام (مع تخطي خطوات)، والانتقال للتسليم بيحدّث المخزون. */
function ItemStatusEditor({ orderId, item, onUpdated }: { orderId: number; item: OrderItem; onUpdated: () => void }) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const confirm = useConfirm()
  // الإيجار ما بيكتمل من هون: بيكتمل بفحص الإرجاع بعد التسليم
  const options = ITEM_STATUS_FLOW.slice(ITEM_STATUS_FLOW.indexOf(item.status) + 1)
    .filter((s) => !(item.item_type === 'RENTAL' && s === 'COMPLETED'))
  const [next, setNext] = useState<OrderItemStatus | ''>(options[0] ?? '')
  const [saving, setSaving] = useState(false)

  if (options.length === 0) return null

  async function save() {
    if (!next) return
    if (next === 'DELIVERED' || next === 'COMPLETED') {
      const ok = await confirm({
        title: t(`نقل العنصر إلى «${ITEM_STATUS_LABEL[next]}»؟`, `Move item to “${ITEM_STATUS_LABEL[next]}”?`),
        message: t('هالخطوة بتعدّل المخزون وما فيك ترجع عنها.', "This step updates the inventory and can't be undone."),
        confirmLabel: t('تأكيد النقل', 'Confirm move'),
      })
      if (!ok) return
    }
    setSaving(true)
    try {
      await adminOrdersApi.updateItemStatus(orderId, item.id, next)
      invalidate('games')
      notify(t(`تم تحديث الحالة إلى «${ITEM_STATUS_LABEL[next]}».`, `Status updated to “${ITEM_STATUS_LABEL[next]}”.`))
      onUpdated()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ord-admin-actions">
      <span className="ord-admin-label">{t('نقل إلى', 'Move to')}</span>
      <CustomSelect
        size="sm"
        inline
        className="ord-admin-select"
        ariaLabel={t('الحالة الجديدة', 'New status')}
        placeholder={t('اختار الحالة الجديدة', 'Choose new status')}
        value={next}
        onChange={(v) => setNext(v as OrderItemStatus)}
        options={options.map((s, i) => ({
          value: s,
          label: ITEM_STATUS_LABEL[s],
          tone: STATUS_TONE[s],
          hint:
            s === 'DELIVERED' || s === 'COMPLETED'
              ? t('بيعدّل المخزون، وما فيك ترجع عنها', "Updates inventory and can't be undone")
              : i === 0
                ? t('الخطوة التالية', 'Next step')
                : t(`تخطّي ${i} ${i === 1 ? 'خطوة' : 'خطوات'}`, `Skips ${i} ${i === 1 ? 'step' : 'steps'}`),
        }))}
      />
      <button type="button" className="ui-btn ui-btn--sm" onClick={save} disabled={saving || !next}>
        {saving ? t('جارٍ الحفظ...', 'Saving...') : t('تحديث الحالة', 'Update status')}
      </button>
    </div>
  )
}


/** شروط السيرفر: حالة GOOD = ولا قطعة متضررة، وغيرها لازم قطعة متضررة وحدة عالأقل وملاحظات. */
type ReturnCondition = 'GOOD' | 'DAMAGED' | 'MISSING_PARTS' | 'UNUSABLE'

/**
 * فحص لعبة مرجعة وإنهاء عنصر الإيجار (POST /admin/orders/:id/items/:itemId/return-inspection).
 * السيرفر بيقبله بس لعنصر إيجار حالته DELIVERED، ومجموع السليم والمتضرر لازم يساوي الكمية.
 */
function ReturnInspection({ orderId, item, onCompleted }: { orderId: number; item: OrderItem; onCompleted: () => void }) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const [condition, setCondition] = useState<ReturnCondition>('GOOD')
  const [goodQty, setGoodQty] = useState(item.quantity)
  const [damagedQty, setDamagedQty] = useState(0)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const conditionLabels: Record<ReturnCondition, string> = {
    GOOD: t('سليمة', 'Good'),
    DAMAGED: t('متضررة', 'Damaged'),
    MISSING_PARTS: t('ناقصها قطع', 'Missing parts'),
    UNUSABLE: t('ما بتنفع للاستعمال', 'Unusable'),
  }

  /* بتغيير الحالة منعدّل الكميات تلقائياً لتضل متوافقة مع شرط السيرفر */
  /* نقطة ملوّنة لكل حالة بقائمة الاختيار */
  const conditionTone: Record<ReturnCondition, SelectTone> = {
    GOOD: 'success',
    DAMAGED: 'orange',
    MISSING_PARTS: 'gold',
    UNUSABLE: 'danger',
  }

  function pickCondition(next: ReturnCondition) {
    setCondition(next)
    if (next === 'GOOD') {
      setGoodQty(item.quantity)
      setDamagedQty(0)
    } else if (damagedQty === 0) {
      setGoodQty(item.quantity - 1)
      setDamagedQty(1)
    }
  }

  const notesRequired = condition !== 'GOOD'
  const error =
    goodQty < 0 || damagedQty < 0 || goodQty + damagedQty !== item.quantity
      ? t(`مجموع السليم والمتضرر لازم يساوي ${item.quantity}.`, `Good plus damaged must equal ${item.quantity}.`)
      : condition === 'GOOD' && damagedQty > 0
        ? t('إذا في قطعة متضررة، اختار حالة غير «سليمة».', 'If any copy is damaged, choose a condition other than Good.')
        : condition !== 'GOOD' && damagedQty === 0
          ? t('حدد كم نسخة متضررة.', 'Set how many copies are damaged.')
          : notesRequired && !notes.trim()
            ? t('اكتب ملاحظة عن حالة اللعبة.', 'Write a note about the game condition.')
            : null

  async function handleInspect() {
    if (error) return
    setSaving(true)
    try {
      await adminReturnInspectionsApi.inspect(orderId, item.id, {
        condition,
        good_quantity: goodQty,
        damaged_quantity: damagedQty,
        notes: notes.trim() || null,
      })
      invalidate('games')
      notify(t('تم فحص المرتجع وإكمال الإيجار.', 'Return inspected and rental completed.'))
      onCompleted()
    } catch (err) {
      // فحص قديم مسجّل من قبل: السيرفر بيطلب نكمّل العنصر بتغيير الحالة
      if (err instanceof ApiError && /^Return inspection already exists/i.test(err.raw ?? '')) {
        try {
          await adminOrdersApi.updateItemStatus(orderId, item.id, 'COMPLETED')
          invalidate('games')
          notify(t('الفحص كان مسجّل من قبل، وتم إكمال الإيجار.', 'The inspection was already logged; the rental is now completed.'))
          onCompleted()
        } catch (err2) {
          notify(errorMessage(err2), 'error')
        }
        return
      }
      notify(errorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  if (!showForm) {
    return (
      <div className="ord-admin-actions">
        <button type="button" className="ui-btn ui-btn--sm" onClick={() => setShowForm(true)}>
          <Package size={16} weight="duotone" />
          {t('فحص الإرجاع', 'Inspect return')}
        </button>
      </div>
    )
  }

  return (
    <div className="ord-admin-actions">
      <div className="ui-form" style={{ width: '100%' }}>
        <div className="ui-field">
          <span>{t('حالة اللعبة', 'Game condition')}</span>
          <CustomSelect
            ariaLabel={t('حالة اللعبة', 'Game condition')}
            placeholder={t('اختر الحالة', 'Select condition')}
            value={condition}
            onChange={(v) => pickCondition(v as ReturnCondition)}
            options={(Object.keys(conditionLabels) as ReturnCondition[]).map((value) => ({
              value,
              label: conditionLabels[value],
              tone: conditionTone[value],
            }))}
          />
        </div>

        <div className="ui-form-row">
          <label className="ui-field">
            <span>{t('نسخ سليمة', 'Good copies')}</span>
            <input type="number" min={0} max={item.quantity} value={goodQty}
              onChange={(e) => setGoodQty(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
          </label>
          <label className="ui-field">
            <span>{t('نسخ متضررة', 'Damaged copies')}</span>
            <input type="number" min={0} max={item.quantity} value={damagedQty}
              onChange={(e) => setDamagedQty(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
          </label>
        </div>

        <label className="ui-field">
          <span>{notesRequired ? t('ملاحظات *', 'Notes *') : t('ملاحظات (اختياري)', 'Notes (optional)')}</span>
          <textarea
            value={notes}
            maxLength={1000}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('شو الضرر أو شو القطع الناقصة…', 'What is damaged or which pieces are missing…')}
            rows={3}
          />
        </label>

        {error && <p className="ui-field-error">{error}</p>}

        <div className="ord-admin-actions" style={{ borderTop: 0, paddingTop: 0 }}>
          <button type="button" className="ui-btn ui-btn--sm ui-btn--ghost" onClick={() => setShowForm(false)} disabled={saving}>
            {t('إلغاء', 'Cancel')}
          </button>
          <button type="button" className="ui-btn ui-btn--sm" onClick={handleInspect} disabled={saving || !!error}>
            {saving ? t('جارٍ الحفظ...', 'Saving...') : t('حفظ الفحص وإكمال الإيجار', 'Save inspection and complete rental')}
          </button>
        </div>
      </div>
    </div>
  )
}
