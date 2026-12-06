import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Storefront, MagnifyingGlass, PencilSimpleLine, TrashSimple } from '@phosphor-icons/react'
import { EmptyState, ErrorState, PageShell, StatusBadge } from '../../components/ui/ui'
import { TableSkeleton } from '../../components/ui/Skeleton'
import { usePreferences } from '../../context/PreferencesContext'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { adminCafesApi } from '../../lib/endpoints'
import { errorMessage } from '../../lib/api'
import { normalizeArabic } from '../../lib/format'
import type { CafeListItem } from '../../lib/types'
import AdminNav from './AdminNav'
import './AdminCafes.css'

type StatusFilter = 'all' | 'ACTIVE' | 'INACTIVE'

export default function AdminCafes() {
  const { t } = usePreferences()
  usePageMeta(t('إدارة المقاهي', 'Manage cafés'), undefined, { noindex: true })
  const { notify } = useToast()
  const confirm = useConfirm()

  const { data, error, loading, reload } = useAsync((signal) => adminCafesApi.list(signal), [])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const rows = useMemo(() => {
    const term = normalizeArabic(q)
    return (data ?? [])
      .filter((c: CafeListItem) => !term || normalizeArabic(`${c.name} ${c.address}`).includes(term))
      .filter((c: CafeListItem) => status === 'all' || c.status === status)
  }, [data, q, status])

  const counts = useMemo(() => ({
    all: data?.length ?? 0,
    ACTIVE: data?.filter((c: CafeListItem) => c.status === 'ACTIVE').length ?? 0,
    INACTIVE: data?.filter((c: CafeListItem) => c.status === 'INACTIVE').length ?? 0,
  }), [data])

  async function handleDelete(cafe: CafeListItem) {
    const ok = await confirm({
      title: t(`حذف "${cafe.name}"؟`, `Delete "${cafe.name}"?`),
      message: t(
        'بتنحذف كل صور المقهى وروابط الألعاب. ما في تراجع.',
        "All café images and game links will be deleted. This can't be undone.",
      ),
      confirmLabel: t('احذف', 'Delete'),
      tone: 'danger' as const,
    })
    if (!ok) return

    setDeletingId(cafe.id)
    try {
      await adminCafesApi.remove(cafe.id)
      notify(t(`تم حذف "${cafe.name}"`, `"${cafe.name}" deleted`), 'success')
      reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={t('إدارة المقاهي', 'Manage cafés')}
      subtitle={t('مقاهي الشركاء: عدّل بيانات المقهى وصوره وألعابه. المقهى الجديد بينضاف لما توافق على طلب انضمامه.', "Partner cafés: edit a café's details, images and games. A new café is added when you approve its application.")}
    >
      <AdminNav />

      <section className="ui-card">
        {/* شريط الأدوات */}
        <div className="acf-toolbar">
          <label className="acf-search">
            <MagnifyingGlass size={16} aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('ابحث باسم المقهى أو العنوان…', 'Search by café name or address…')}
              aria-label={t('بحث', 'Search')}
            />
          </label>

          <div className="acf-chips" role="group" aria-label={t('الحالة', 'Status')}>
            {(
              [
                ['all',      t('الكل',      'All')],
                ['ACTIVE',   t('فعّالة',    'Active')],
                ['INACTIVE', t('موقوفة',    'Inactive')],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`acf-chip ${status === key ? 'is-active' : ''}`}
                aria-pressed={status === key}
                onClick={() => setStatus(key)}
              >
                {label} <span>{counts[key]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* المحتوى */}
        {loading && !data ? (
          <TableSkeleton rows={6} cols={5} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Storefront size={28} />}
            title={t('ما في مقاهي بهالفلتر', 'No cafés match this filter')}
          />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table acf-table">
              <thead>
                <tr>
                  <th>{t('المقهى', 'Café')}</th>
                  <th>{t('العنوان', 'Address')}</th>
                  <th>{t('الهاتف', 'Phone')}</th>
                  <th>{t('أوقات العمل', 'Hours')}</th>
                  <th>{t('الحالة', 'Status')}</th>
                  <th><span className="sr-only">{t('إجراءات', 'Actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((cafe: CafeListItem) => (
                  <tr key={cafe.id}>
                    {/* الاسم + صورة */}
                    <td className="ui-td-main">
                      <span className="acf-cafe">
                        <span className="acf-cafe-img">
                          {cafe.primary_image_url
                            ? <img width={80} height={80} src={cafe.primary_image_url} alt="" loading="lazy" />
                            : <Storefront size={22} />}
                        </span>
                        <span>
                          <b>{cafe.name}</b>
                          <small>#{cafe.id}</small>
                        </span>
                      </span>
                    </td>
                    <td className="acf-address ui-td-wide" data-label={t('العنوان', 'Address')}>{cafe.address}</td>
                    <td className="acf-phone" data-label={t('الهاتف', 'Phone')}><span dir="ltr">{cafe.phone}</span></td>
                    <td className="acf-hours" data-label={t('أوقات العمل', 'Hours')}>
                      <span dir="ltr">{cafe.opens_at} – {cafe.closes_at}</span>
                    </td>
                    <td data-label={t('الحالة', 'Status')}>
                      {cafe.status === 'ACTIVE'
                        ? <StatusBadge tone="success">{t('فعّال', 'Active')}</StatusBadge>
                        : <StatusBadge tone="neutral">{t('موقوف', 'Inactive')}</StatusBadge>}
                    </td>
                    <td className="ui-td-actions">
                      <span className="acf-actions">
                        <Link
                          className="ui-btn ui-btn--ghost ui-btn--sm"
                          to={`/admin/cafes/${cafe.id}`}
                          aria-label={t(`تعديل ${cafe.name}`, `Edit ${cafe.name}`)}
                        >
                          <PencilSimpleLine size={14} aria-hidden="true" /> {t('تعديل', 'Edit')}
                        </Link>
                        <button
                          type="button"
                          className="ui-btn ui-btn--danger ui-btn--sm"
                          disabled={deletingId === cafe.id}
                          aria-label={t(`حذف ${cafe.name}`, `Delete ${cafe.name}`)}
                          onClick={() => handleDelete(cafe)}
                        >
                          <TrashSimple size={14} aria-hidden="true" />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PageShell>
  )
}