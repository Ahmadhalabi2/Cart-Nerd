import { useCallback, useEffect, useRef, useState } from 'react'
import { gamesApi } from '../../lib/endpoints'
import type { GameListItem } from '../../lib/types'

export interface GamesQuery {
  q?: string
  category_id?: string
  level_game?: string
  /** newest | name | rent-asc | rent-desc | buy-asc | buy-desc */
  sort?: string
  min_players?: number
  max_players?: number
  min_duration?: number
  max_duration?: number
  min_age?: number
  max_age?: number
}

/**
 * ألعاب من السيرفر بصفحات (10 بكل طلب) مع فلترة السيرفر وترتيبه (GamesQuery).
 * loadAll = كمّل جلب الصفحات لحالك (بنحتاجه للمفضلة بس).
 * بتغيّر الفلتر بيرجع من أول صفحة (cursor بيتصفّر).
 */
export function useGamesPages(query: GamesQuery, loadAll: boolean) {
  const [items, setItems] = useState<GameListItem[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>()
  const [nonce, setNonce] = useState(0)
  const key = JSON.stringify(query)
  const generation = useRef(0)

  const fetchPage = useCallback(
    async (after: string | undefined, gen: number, signal: AbortSignal) => {
      setLoading(true)
      try {
        const page = await gamesApi.page({ ...(JSON.parse(key) as GamesQuery), cursor: after }, signal)
        if (gen !== generation.current) return
        setItems((cur) => (after ? [...cur, ...page.items] : page.items))
        setCursor(page.next_cursor)
        setHasMore(page.has_more && !!page.next_cursor)
        if (typeof page.total === 'number') setTotal(page.total)
        setError(undefined)
      } catch (err) {
        if (gen === generation.current && !signal.aborted) setError(err)
      } finally {
        if (gen === generation.current && !signal.aborted) setLoading(false)
      }
    },
    [key],
  )

  // فلتر جديد (أو إعادة محاولة): ابدأ من الصفحة الأولى
  useEffect(() => {
    const ctrl = new AbortController()
    const gen = ++generation.current
    setItems([])
    setCursor(null)
    setHasMore(false)
    setTotal(null)
    void fetchPage(undefined, gen, ctrl.signal)
    return () => ctrl.abort()
  }, [fetchPage, nonce])

  const loadMore = useCallback(() => {
    if (!hasMore || loading || !cursor) return
    void fetchPage(cursor, generation.current, new AbortController().signal)
  }, [hasMore, loading, cursor, fetchPage])

  // تحميل باقي الصفحات تلقائياً عند الحاجة
  useEffect(() => {
    if (loadAll) loadMore()
  }, [loadAll, loadMore])

  return { items, total, hasMore, loading, error, loadMore, reload: () => setNonce((n) => n + 1) }
}
