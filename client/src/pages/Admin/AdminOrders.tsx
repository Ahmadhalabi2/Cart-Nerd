import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DownloadSimple, MagnifyingGlass, Receipt, SpinnerGap, X } from '@phosphor-icons/react'
import { EmptyState, ErrorState, PageShell, Pagination } from '../../components/ui/ui'
import { TableSkeleton } from '../../components/ui/Skeleton'
import DatePicker from '../../components/ui/DatePicker'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import { adminOrdersApi } from '../../lib/endpoints'
import { downloadCsv, fetchAllOrders, ordersToCsv } from '../../lib/adminData'
import type { OrderQuery, OrderStatus, OrderSummary } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import OrdersTable, { OrderFilters } from '../Orders/OrdersTable'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import AdminNav from './AdminNav'
import { ORDER_STATUS_LABEL } from '../../lib/format'
import './AdminCafes.css'

const STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]
const PAGE = 20

/** YYYY-MM-DD بتوقيت محلي */
const localDay = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function AdminOrders() {
  const { t } = usePreferences()
  const { notify } = useToast()
  usePageMeta(t('إدارة الطلبات', 'Manage orders'), undefined, { noindex: true })
  // الفلتر ممكن يجي من الرابط (لوحة التحكم بتفتح ?status=PENDING مثلاً)
  const [params] = useSearchParams()
  const [query, setQuery] = useState<OrderQuery>(() => {
    const status = params.get('status')
    const type = params.get('type')
    return {
      page: 1,
      limit: PAGE,
      ...(status && STATUSES.includes(status as OrderStatus) ? { status: status as OrderStatus } : {}),
      ...(type === 'RENTAL' || type === 'PURCHASE' ? { order_type: type } : {}),
    }
  })

  // بحث (رقم طلب أو مستخدم) + تاريخ: السيرفر ما بيدعمهم، فمنحمّل كل الطلبات ومنفلتر هون
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [exporting, setExporting] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setTerm(search.trim().replace(/^#/, '')), 300)
    return () => window.clearTimeout(id)
  }, [search])

  const extra = !!term || !!from || !!to
  const page = query.page ?? 1

  const matches = useMemo(
    () => (o: OrderSummary) =>
      (!term || String(o.id).includes(term) || String(o.user_id ?? '').includes(term)) &&
      (!from || localDay(o.created_at) >= from) &&
      (!to || localDay(o.created_at) <= to),
    [term, from, to],
  )

  const { data, error, loading, reload } = useAsync(async (signal) => {
    if (!extra) return adminOrdersApi.list(query, signal)
    const all = (await fetchAllOrders({ order_type: query.order_type, status: query.status }, signal)).filter(matches)
    return { items: all.slice((page - 1) * PAGE, page * PAGE), total: all.length, page, limit: PAGE }
  }, [query, extra, matches])

  const clearExtra = () => {
    setSearch('')
    setTerm('')
    setFrom('')
    setTo('')
    setQuery((q) => ({ ...q, page: 1 }))
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const all = (await fetchAllOrders({ order_type: query.order_type, status: query.status })).filter(matches)
      downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}.csv`, ordersToCsv(all))
      notify(t(`تم تصدير ${all.length} طلب.`, `Exported ${all.length} orders.`))
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setExporting(false)
    }
  }

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={t('إدارة الطلبات', 'Manage orders')}
      subtitle={t('كل طلبات الإيجار والشراء — افتح الطلب لتحديث حالة عناصره.', 'All rental and purchase orders — open an order to update its items.')}
      actions={
        <button type="button" className="ui-btn ui-btn--ghost" onClick={exportCsv} disabled={exporting}>
          {exporting ? <SpinnerGap size={15} className="ui-spin" aria-hidden="true" /> : <DownloadSimple size={15} aria-hidden="true" />}
          {t('تصدير CSV', 'Export CSV')}
        </button>
      }
    >
      <AdminNav />
      <section className="ui-card">
        <div className="acf-toolbar">
          <label className="acf-search">
            <MagnifyingGlass size={16} aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              inputMode="numeric"
              placeholder={t('ابحث برقم الطلب أو المستخدم…', 'Search by order or user number…')}
              aria-label={t('بحث', 'Search')}
            />
          </label>
          <div className="adm-date">
            <label htmlFor="adm-date-from">{t('من', 'From')}</label>
            <DatePicker
              id="adm-date-from"
              allowPast
              value={from}
              max={to || undefined}
              placeholder={t('من تاريخ', 'From date')}
              onChange={(v) => { setFrom(v); setQuery((q) => ({ ...q, page: 1 })) }}
              onClear={() => { setFrom(''); setQuery((q) => ({ ...q, page: 1 })) }}
            />
          </div>
          <div className="adm-date">
            <label htmlFor="adm-date-to">{t('إلى', 'To')}</label>
            <DatePicker
              id="adm-date-to"
              allowPast
              value={to}
              min={from || undefined}
              placeholder={t('إلى تاريخ', 'To date')}
              onChange={(v) => { setTo(v); setQuery((q) => ({ ...q, page: 1 })) }}
              onClear={() => { setTo(''); setQuery((q) => ({ ...q, page: 1 })) }}
            />
          </div>
          {extra && (
            <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={clearExtra}>
              <X size={14} aria-hidden="true" /> {t('مسح البحث', 'Clear search')}
            </button>
          )}
        </div>
        <OrderFilters query={query} onChange={setQuery} />
        {loading && !data ? (
          <TableSkeleton rows={8} cols={7} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState icon={<Receipt size={28} />} title={t('ما في طلبات', 'No orders')} />
        ) : (
          <>
            <OrdersTable orders={data.items} basePath="/admin/orders" showUser />
            <Pagination page={data.page} total={data.total} limit={data.limit} onChange={(p) => setQuery((q) => ({ ...q, page: p }))} />
          </>
        )}
      </section>
    </PageShell>
  )
}
