import { useEffect, useState } from 'react'
import { usePreferences } from '../../context/PreferencesContext'
import { adminCafeApplicationsApi } from '../../lib/endpoints'
import { usePageMeta } from '../../lib/usePageMeta'
import { errorMessage } from '../../lib/api'
import { Check, X, Clock, MapPin, Phone, User, WarningCircle } from '@phosphor-icons/react'
import './AdminCafeApplications.css'
import { formatDate } from '../../lib/format'

interface CafeApplication {
  id: number
  owner_name: string
  cafe_name: string
  email: string
  phone: string
  address: string
  description?: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejection_reason?: string
  image_url?: string
  created_at: string
}

export default function AdminCafeApplications() {
  const { t } = usePreferences()
  usePageMeta(
    t('طلبات المقاهي', 'Cafe Applications'),
    t('إدارة طلبات انضمام المقاهي', 'Manage cafe join requests')
  )

  const [loading, setLoading] = useState(true)
  const [applications, setApplications] = useState<CafeApplication[]>([])
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING')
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
      setApplications(data?.items || [])
    } catch (err) {
      console.error('Failed to load applications:', err)
    } finally {
      setLoading(false)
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
    const reason = prompt(t('سبب الرفض (اختياري):', 'Rejection reason (optional):'))
    if (reason === null) return
    
    try {
      setProcessingId(id)
      await adminCafeApplicationsApi.reject(id, reason || undefined)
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
              {app.image_url && (
                <div className="application-image">
                  <img width={400} height={300} src={app.image_url} alt={app.cafe_name} loading="lazy" />
                </div>
              )}
              
              <div className="application-content">
                <div className="application-header">
                  <div>
                    <h3>{app.cafe_name}</h3>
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
                    <span>{app.owner_name}</span>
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
    </div>
  )
}
