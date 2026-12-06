import { useEffect } from 'react'

/** يصعد الصفحة لأعلى عند تغيير الـ dep */
export function useScrollTop(dep: unknown) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [dep])
}
