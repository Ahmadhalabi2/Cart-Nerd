import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import PageLoader from '../PageLoader/PageLoader'
import './RouteGate.css'

const OVERLAY_DELAY = 120 // ms: إذا كل شي جاهز قبل هيك ما بيبيّن اللودر أبداً (تنقّل فوري بدون رمشة)
const MAX_WAIT = 3500 // ms: ما منعلّق المستخدم أكتر من هيك، مهما صار

/** الصفحة جاهزة؟ كل ملفات التنسيق نزلت، اللودر تبع الـ Suspense راح، وصور أول الشاشة انحمّلت */
function pageReady(host: HTMLElement): boolean {
  // لسا عم تتحمّل ملفات الصفحة (لودر الـ Suspense، مو لودر البوابة نفسها)
  if (host.querySelector(':scope > :not(.route-gate-overlay) .page-loader, :scope > .page-loader')) return false
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
    if (!link.sheet) return false
  }
  const vh = window.innerHeight
  for (const img of host.querySelectorAll<HTMLImageElement>('img')) {
    if (img.loading === 'lazy') continue
    const top = img.getBoundingClientRect().top
    if (top > vh) continue // تحت أول شاشة: ما منستناها
    if (!img.complete) return false
  }
  return true
}

/**
 * بوابة التنقّل: بتخبّي الصفحة الجديدة وبتبيّن شاشة التحميل (النرد) لحد ما تصير جاهزة بالكامل
 * (ملفاتها وتنسيقها وصور أول شاشة)، بدل ما تبلّش فاضية وبعدين تنبني قدام المستخدم.
 * بتنطبق على كل الصفحات لأنها بتلفّ كل الـ Routes.
 */
export default function RouteGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const hostRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [showOverlay, setShowOverlay] = useState(false)
  const [lastPath, setLastPath] = useState(pathname)

  // مسار جديد = رجعنا نستنى (بنفس الريندر، بدون ما تبيّن الصفحة الجديدة نص ثانية)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setReady(false)
    setShowOverlay(false)
  }

  useEffect(() => {
    let cancelled = false
    const started = performance.now()
    const overlayTimer = window.setTimeout(() => !cancelled && setShowOverlay(true), OVERLAY_DELAY)
    let frame = 0
    let stable = 0
    const tick = () => {
      if (cancelled) return
      const host = hostRef.current
      const timedOut = performance.now() - started > MAX_WAIT
      if (host && pageReady(host)) stable++
      else stable = 0
      // جاهزة لإطارين ورا بعض (ثابتة)، أو خلص الوقت
      if (stable >= 2 || timedOut) {
        setReady(true)
        setShowOverlay(false)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      window.clearTimeout(overlayTimer)
    }
  }, [pathname])

  return (
    <div ref={hostRef} className={`route-gate ${ready ? 'is-ready' : 'is-loading'}`} aria-busy={!ready}>
      {children}
      {!ready && showOverlay && (
        <div className="route-gate-overlay">
          <PageLoader />
        </div>
      )}
    </div>
  )
}
