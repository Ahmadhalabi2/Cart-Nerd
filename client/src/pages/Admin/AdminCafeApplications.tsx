import { useEffect, useState } from 'react'
import { usePreferences } from '../../context/PreferencesContext'
import { adminCafeApplicationsApi } from '../../lib/endpoints'
import { usePageMeta } from '../../lib/usePageMeta'
import { errorMessage } from '../../lib/api'
import { Check, X, Clock, MapPin, Phone, User, WarningCircle } from '@phosphor-icons/react'
import './AdminCafeApplications.css'
import { formatDate } from '../../lib/format'
import type { CafeApplication } from '../../lib/types'

/* شكل الرد الفعلي من الباك: name وmedia وopens_at/closes_at؛ وممكن يجي معه بيانات المتقدّم */
type AdminApplication = CafeApplication & {
  user_name?: string | null
  user_email?: string | null
  user?: { name?: string | null; email?: string | null } | null
}

export default function AdminCafeApplications() {
  const { t } = usePreferences()
  usePageMeta(
    t('طلبات المقاهي', 'Cafe Applications'),
    t('إدارة طلبات انضمام المقاهي', 'Manage cafe join requests')
  )

  const [loading, setLoading] = useState(true)
  const [applications, setApplications] = useState<AdminApplication[]>([])
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING')
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [processingId, setProcessingId] = useState<number | null>(null)

  useEffect(() => {
    loadApplications()
    // loadApplications بتتعرّف بكل رسم وبتقرأ filter؛ المطلوب إعادة التحميل عند تغيّر الفلتر بس
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter])

  const loadApplications = async () => {
    try {
      setLoading(true)
      const params = filter === 'ALL' ? {} : { status: filter }
      const data = await adminCafeApplicationsApi.list(params)
      setApplications(Array.isArray(data) ? data : data?.items || [])
      setNextCursor(data?.next_cursor ?? null)
    } catch (err) {
      console.error('Failed to load applications:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadMore = async () => {
    if (!nextCursor) return
    try {
      setLoadingMore(true)
      const params = filter === 'ALL' ? { cursor: nextCursor } : { status: filter, cursor: nextCursor }
      const data = await adminCafeApplicationsApi.list(params)
      setApplications((prev) => [...prev, ...(Array.isArray(data) ? data : data?.items || [])])
      setNextCursor(data?.next_cursor ?? null)
    } catch (err) {
      alert(errorMessage(err))
    } finally {
      setLoadingMore(false)
    }
  }

  const handleApprove = async (id: number) => {
    if (!confirm(t('هل تريد قبول هذا الطلب؟', 'Approve this application?'))) return
    
    try {
      setProcessingId(id)
      await adminCafeApplicationsApi.approve(id)
      await loadApplications()
    } catch (err) {
      alert(errorMessage(err) || t('فشل قبول الطلب', 'Failed to approve'))
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (id: number) => {
    /* الباك بيطلب سبب 3 أحرف على الأقل وبيظهر للمتقدّم */
    const reason = prompt(t('سبب الرفض (مطلوب، 3 أحرف على الأقل، بيشوفه صاحب الطلب):', 'Rejection reason (required, min 3 chars, shown to the applicant):'))
    if (reason === null) return
    if (reason.trim().length < 3) {
      alert(t('اكتب سبب الرفض (3 أحرف على الأقل).', 'Enter a rejection reason (at least 3 characters).'))
      return
    }
    
    try {
      setProcessingId(id)
      await adminCafeApplicationsApi.reject(id, reason.trim())
      await loadApplications()
    } catch (err) {
      alert(errorMessage(err) || t('فشل رفض الطلب', 'Failed to reject'))
    } finally {
      setProcessingId(null)
    }
  }

  const statusColors = {
    PENDING: 'warning',
    APPROVED: 'success',
    REJECTED: 'danger',
  }

  const statusLabels = {
    PENDING: t('قيد الانتظار', 'Pending'),
    APPROVED: t('مقبول', 'Approved'),
    REJECTED: t('مرفوض', 'Rejected'),
  }

  return (
    <div className="admin-cafe-applications">
      <header className="applications-header">
        <div>
          <h1>{t('طلبات المقاهي', 'Cafe Applications')}</h1>
          <p>{t('مراجعة وقبول/رفض طلبات انضمام المقاهي الجديدة', 'Review and approve/reject new cafe join requests')}</p>
        </div>
      </header>

      {/* فلاتر الحالة */}
      <div className="status-filters">
        {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`filter-btn ${filter === status ? 'active' : ''}`}
          >
            {status === 'ALL' ? t('الكل', 'All') : statusLabels[status]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>{t('جاري التحميل...', 'Loading...')}</p>
        </div>
      ) : applications.length === 0 ? (
        <div className="empty-state">
          <Clock size={48} weight="duotone" />
          <p>{t('لا توجد طلبات', 'No applications')}</p>
        </div>
      ) : (
        <div className="applications-list">
          {applications.map((app) => (
            <article key={app.id} className="application-card">
              {app.media?.[0]?.url && (
                <div className="application-image">
                  <img width={400} height={300} src={(app.media.find((m) => m.is_primary) ?? app.media[0]).url} alt={app.name} loading="lazy" />
                </div>
              )}
              
              <div className="application-content">
                <div className="application-header">
                  <div>
                    <h3>{app.name}</h3>
                    <span className={`status-badge status-badge--${statusColors[app.status]}`}>
                      {statusLabels[app.status]}
                    </span>
                  </div>
                  {app.status === 'PENDING' && (
                    <div className="application-actions">
                      <button
                        onClick={() => handleApprove(app.id)}
                        disabled={processingId === app.id}
                        className="action-btn action-btn--approve"
                        title={t('قبول', 'Approve')}
                      >
                        <Check size={18} weight="bold" />
                      </button>
                      <button
                        onClick={() => handleReject(app.id)}
                        disabled={processingId === app.id}
                        className="action-btn action-btn--reject"
                        title={t('رفض', 'Reject')}
                      >
                        <X size={18} weight="bold" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="application-details">
                  <div className="detail-item">
                    <User size={16} weight="duotone" />
                    <span>{app.user?.name ?? app.user_name ?? app.user?.email ?? app.user_email ?? `#${app.user_id}`}</span>
                  </div>
                  <div className="detail-item">
                    <Clock size={16} weight="duotone" />
                    <span dir="ltr">{app.opens_at} – {app.closes_at}</span>
                  </div>
                  <div className="detail-item">
                    <Phone size={16} weight="duotone" />
                    <span dir="ltr">{app.phone}</span>
                  </div>
                  <div className="detail-item">
                    <MapPin size={16} weight="duotone" />
                    <span>{app.address}</span>
                  </div>
                </div>

                {app.description && (
                  <p className="application-description">{app.description}</p>
                )}

                {app.status === 'REJECTED' && app.rejection_reason && (
                  <div className="rejection-reason">
                    <WarningCircle size={16} weight="duotone" />
                    <span>{app.rejection_reason}</span>
                  </div>
                )}

                <time className="application-date">
                  {formatDate(app.created_at)}
                </time>
              </div>
            </article>
          ))}
        </div>
      )}
      {nextCursor && !loading && (
        <button type="button" className="filter-btn" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? t('جاري التحميل...', 'Loading...') : t('عرض المزيد', 'Show more')}
        </button>
      )}
    </div>
  )
}
