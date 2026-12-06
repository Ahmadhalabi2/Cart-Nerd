/**
 * Loading States - حالات تحميل محسنة
 */
import './LoadingStates.css'

/**
 * Spinner دائري بسيط
 */
export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return <div className={`loading-spinner loading-spinner--${size}`} role="status" aria-label="Loading..." />
}

/**
 * Loading overlay للـmodals والـpopups
 */
export function LoadingOverlay({ message }: { message?: string }) {
  return (
    <div className="loading-overlay">
      <div className="loading-overlay-content">
        <Spinner size="lg" />
        {message && <p>{message}</p>}
      </div>
    </div>
  )
}

/**
 * Skeleton للـstat cards
 */
export function StatCardSkeleton() {
  return (
    <div className="stat-card-skeleton">
      <div className="skeleton-icon" />
      <div className="skeleton-content">
        <div className="skeleton-line skeleton-line--sm" />
        <div className="skeleton-line skeleton-line--lg" />
      </div>
    </div>
  )
}

/**
 * Skeleton للجداول
 */
export function TableRowSkeleton({ cols = 5 }: { cols?: number }) {
  return (
    <tr className="table-row-skeleton">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i}>
          <div className="skeleton-line" />
        </td>
      ))}
    </tr>
  )
}

/**
 * Skeleton للبطاقات
 */
export function CardSkeleton() {
  return (
    <div className="card-skeleton">
      <div className="skeleton-image" />
      <div className="skeleton-content">
        <div className="skeleton-line skeleton-line--lg" />
        <div className="skeleton-line skeleton-line--md" />
        <div className="skeleton-line skeleton-line--sm" />
      </div>
    </div>
  )
}

/**
 * Loading button state
 */
export function ButtonLoading({ children, loading }: { children: React.ReactNode; loading: boolean }) {
  return (
    <>
      {loading && <Spinner size="sm" />}
      {children}
    </>
  )
}

/**
 * Skeleton للقوائم
 */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="list-skeleton">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="list-skeleton-item">
          <div className="skeleton-circle" />
          <div className="skeleton-lines">
            <div className="skeleton-line skeleton-line--md" />
            <div className="skeleton-line skeleton-line--sm" />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Inline loading indicator
 */
export function InlineLoading({ text }: { text: string }) {
  return (
    <div className="inline-loading">
      <Spinner size="sm" />
      <span>{text}</span>
    </div>
  )
}

/**
 * Progress bar
 */
export function ProgressBar({ progress, label }: { progress: number; label?: string }) {
  return (
    <div className="progress-bar-wrapper">
      {label && <span className="progress-label">{label}</span>}
      <div className="progress-bar">
        <div className="progress-bar-fill" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
      </div>
      <span className="progress-percent">{Math.round(progress)}%</span>
    </div>
  )
}

/**
 * Skeleton page للصفحات الكاملة
 */
export function PageSkeleton() {
  return (
    <div className="page-skeleton">
      <div className="page-skeleton-header">
        <div className="skeleton-line skeleton-line--lg" style={{ width: '30%' }} />
        <div className="skeleton-line skeleton-line--md" style={{ width: '50%' }} />
      </div>
      <div className="page-skeleton-content">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  )
}

/**
 * Pulsing dot indicator
 */
export function PulsingDot() {
  return <span className="pulsing-dot" />
}

/**
 * Skeleton للـcoupons
 */
export function CouponSkeleton() {
  return (
    <div className="coupon-skeleton">
      <div className="skeleton-line skeleton-line--sm" style={{ width: '40%' }} />
      <div className="skeleton-box" />
      <div className="skeleton-line skeleton-line--md" style={{ width: '60%' }} />
    </div>
  )
}
