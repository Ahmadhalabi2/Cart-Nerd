import { useEffect, useState } from 'react'
import { usePreferences } from '../../context/PreferencesContext'
import './PageLoader.css'

const SHOW_DELAY = 200 // ms: إذا الصفحة وصلت أسرع من هيك ما منبيّن اللودر أبداً (بدون رمشة)

/**
 * شاشة تحميل الصفحات: بتظهر كـ fallback للـ Suspense لما تتحمّل صفحة لأول مرة.
 * اللوغو بيتحرّك بالـ CSS جوّا ملف الـ SVG، فما في JS للحركة.
 */
export default function PageLoader({ label }: { label?: string }) {
  const { t } = usePreferences()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setVisible(true), SHOW_DELAY)
    return () => window.clearTimeout(t)
  }, [])

  return (
    <main className={`page-loader ${visible ? 'is-visible' : ''}`} role="status" aria-live="polite" aria-busy="true">
      <span className="page-loader-bar" aria-hidden="true" />

      {/* اللوغو نفسه هو اللودر: النقطتين بيصيروا نرد، والنجمة بتنقلب ورقة (public/kartnard-loader.svg) */}
      <img className="page-loader-logo" src="/kartnard-loader.svg" width={168} height={123} alt="" aria-hidden="true" />

      <p className="page-loader-label">{label ?? t('عم نجهّز اللمة…', 'Setting up the game night…')}</p>
    </main>
  )
}
