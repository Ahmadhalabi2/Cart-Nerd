import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MagnifyingGlass, PencilSimpleLine, Plus, GameController } from '@phosphor-icons/react'
import { EmptyState, ErrorState, PageShell, StatusBadge } from '../../components/ui/ui'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import { TableSkeleton } from '../../components/ui/Skeleton'
import { usePreferences } from '../../context/PreferencesContext'
import { formatPrice, gameImage, LEVEL_LABEL, normalizeArabic } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import { loadCatalog } from '../Games/Games'
import AdminNav from './AdminNav'
import './AdminGames.css'

type StatusFilter = 'all' | 'ACTIVE' | 'INACTIVE' | 'low'

export default function AdminGames() {
  const { t } = usePreferences()
  usePageMeta(t('إدارة الألعاب', 'Manage games'), undefined, { noindex: true })
  const { data, error, loading, reload } = useAsync(() => loadCatalog(), [])

  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const catName = useMemo(() => new Map(data?.categories.map((c) => [c.id, c.name]) ?? []), [data])
  const rows = useMemo(() => {
    const term = normalizeArabic(q)
    return (data?.games ?? [])
      .filter((g) => !term || normalizeArabic(`${g.name} ${g.description}`).includes(term))
      .filter((g) => !category || String(g.category_id) === category)
      .filter((g) =>
        status === 'all' ? true : status === 'low' ? g.status === 'ACTIVE' && g.available_quantity <= 1 : g.status === status,
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
  }, [data, q, category, status])

  const counts = useMemo(() => {
    const games = data?.games ?? []
    return {
      all: games.length,
      ACTIVE: games.filter((g) => g.status === 'ACTIVE').length,
      INACTIVE: games.filter((g) => g.status === 'INACTIVE').length,
      low: games.filter((g) => g.status === 'ACTIVE' && g.available_quantity <= 1).length,
    }
  }, [data])

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={t('إدارة الألعاب', 'Manage games')}
      subtitle={t('كل ألعاب المكتبة: عدّل التفاصيل والأسعار والمخزون والحالة.', 'Every game in the library: edit details, prices, stock and status.')}
      actions={
        <Link className="ui-btn" to="/admin/games/new">
          <Plus size={15} aria-hidden="true" /> {t('لعبة جديدة', 'New game')}
        </Link>
      }
    >
      <AdminNav />
      <section className="ui-card">
        <div className="agm-toolbar">
          <label className="agm-search">
            <MagnifyingGlass size={16} aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ابحث باسم اللعبة…', 'Search by game name…')} aria-label={t('بحث', 'Search')} />
          </label>
          <CustomSelect
            size="sm"
            inline
            className="agm-cat-select"
            ariaLabel={t('التصنيف', 'Category')}
            placeholder={t('كل التصنيفات', 'All categories')}
            value={category}
            onChange={setCategory}
            options={[{ value: '', label: t('كل التصنيفات', 'All categories') }, ...(data?.categories.map((c) => ({ value: String(c.id), label: c.name })) ?? [])]}
          />
          <div className="agm-chips" role="group" aria-label={t('الحالة', 'Status')}>
            {(
              [
                ['all', t('الكل', 'All')],
                ['ACTIVE', t('فعّالة', 'Active')],
                ['INACTIVE', t('موقوفة', 'Inactive')],
                ['low', t('مخزون منخفض', 'Low stock')],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button key={key} type="button" className={`agm-chip ${status === key ? 'is-active' : ''}`} aria-pressed={status === key} onClick={() => setStatus(key)}>
                {label} <span>{counts[key]}</span>
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <TableSkeleton rows={8} cols={7} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<GameController size={28} />} title={t('ما في ألعاب بهالفلتر', 'No games match this filter')} />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table agm-table">
              <thead>
                <tr>
                  <th>{t('اللعبة', 'Game')}</th>
                  <th>{t('التصنيف', 'Category')}</th>
                  <th>{t('الصعوبة', 'Level')}</th>
                  <th>{t('إيجار/يوم', 'Rent/day')}</th>
                  <th>{t('شراء', 'Buy')}</th>
                  <th>{t('المتاح', 'Available')}</th>
                  <th>{t('الحالة', 'Status')}</th>
                  <th>
                    <span className="sr-only">{t('إجراءات', 'Actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((g) => (
                  <tr key={g.id}>
                    <td className="ui-td-main">
                      <span className="agm-game">
                        <img width={80} height={80} src={gameImage(g.primary_image_url)} alt="" loading="lazy" />
                        <span>
                          <b>{g.name}</b>
                          <small>#{g.id}</small>
                        </span>
                      </span>
                    </td>
                    <td data-label={t('التصنيف', 'Category')}>{catName.get(g.category_id) ?? '—'}</td>
                    <td data-label={t('الصعوبة', 'Level')}>{LEVEL_LABEL[g.level_game]}</td>
                    <td data-label={t('إيجار/يوم', 'Rent/day')}>{formatPrice(g.rental_price_per_day)}</td>
                    <td data-label={t('شراء', 'Buy')}>{formatPrice(g.purchase_price)}</td>
                    <td data-label={t('المتاح', 'Available')}>
                      <span className={`agm-qty ${g.available_quantity === 0 ? 'is-out' : g.available_quantity <= 1 ? 'is-low' : ''}`}>{g.available_quantity}</span>
                    </td>
                    <td data-label={t('الحالة', 'Status')}>
                      {g.status === 'ACTIVE' ? (
                        <StatusBadge tone="success">{t('فعّالة', 'Active')}</StatusBadge>
                      ) : (
                        <StatusBadge tone="neutral">{t('موقوفة', 'Inactive')}</StatusBadge>
                      )}
                    </td>
                    <td className="ui-td-actions">
                      <Link className="ui-btn ui-btn--ghost ui-btn--sm" to={`/admin/games/${g.id}`} aria-label={t(`تعديل ${g.name}`, `Edit ${g.name}`)}>
                        <PencilSimpleLine size={14} aria-hidden="true" /> {t('تعديل', 'Edit')}
                      </Link>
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