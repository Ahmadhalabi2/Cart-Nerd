import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

/**
 * موضع لوحة عايمة (قائمة/تقويم) تحت عنصر مرجعي، بـ position: fixed.
 * منعرضها بـ portal على body حتى ما يقصّها overflow ولا ترتيب طبقات أي حاوية (مشاكل Safari على الآيفون).
 */
export function useAnchoredPanel(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  opts: { width?: number; maxHeight: number; matchWidth?: boolean; minWidth?: number },
): CSSProperties | null {
  const [style, setStyle] = useState<CSSProperties | null>(null)
  const { width, maxHeight, matchWidth, minWidth } = opts

  const compute = useCallback(() => {
    const el = anchorRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const gap = 6
    const margin = 8
    const w = Math.min(vw - margin * 2, width ?? Math.max(r.width, minWidth ?? 0))
    const rtl = getComputedStyle(el).direction === 'rtl'
    const left = Math.min(Math.max(rtl ? r.right - w : r.left, margin), vw - w - margin)
    const below = vh - r.bottom - gap - margin
    const above = r.top - gap - margin
    const placeBelow = below >= Math.min(maxHeight, 220) || below >= above
    const room = Math.max(120, placeBelow ? below : above)
    const base: CSSProperties = {
      position: 'fixed',
      left,
      width: matchWidth ? w : undefined,
      minWidth: matchWidth ? undefined : w,
      maxHeight: Math.min(maxHeight, room),
      zIndex: 2000,
    }
    setStyle(placeBelow ? { ...base, top: r.bottom + gap } : { ...base, bottom: vh - r.top + gap })
  }, [anchorRef, width, maxHeight, matchWidth, minWidth])

  useLayoutEffect(() => {
    if (!open) { setStyle(null); return }
    compute()
  }, [open, compute])

  useEffect(() => {
    if (!open) return
    window.addEventListener('resize', compute)
    window.addEventListener('scroll', compute, true)
    window.visualViewport?.addEventListener('resize', compute)
    return () => {
      window.removeEventListener('resize', compute)
      window.removeEventListener('scroll', compute, true)
      window.visualViewport?.removeEventListener('resize', compute)
    }
  }, [open, compute])

  return style
}
