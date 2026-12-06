import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useCallback, type DependencyList } from 'react'
import { useAuth } from '../context/AuthContext'

export interface AsyncState<T> {
  data: T | undefined
  error: unknown
  loading: boolean
  reload: () => void
}

/**
 * تحميل بيانات (فوق TanStack Query): كاش بين الصفحات، إلغاء الطلب القديم، وإعادة محاولة بـ reload().
 * المفتاح = كود الدالة + الاعتماديات + المستخدم الحالي (حتى ما تظهر بيانات حساب لحساب ثاني).
 */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, deps: DependencyList): AsyncState<T> {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['async', load.toString(), user?.id ?? null, ...deps],
    // نغلّف القيمة لأن React Query ما بيقبل undefined
    queryFn: async ({ signal }) => ({ value: await load(signal) }),
    placeholderData: keepPreviousData,
    staleTime: 0, // يعرض الكاش فوراً ويحدّث بالخلفية، فما بتظهر بيانات قديمة بعد تعديل
    retry: false,
    refetchOnWindowFocus: false,
  })
  const { refetch } = query
  const reload = useCallback(() => void refetch(), [refetch])
  return { data: query.data?.value, error: query.error ?? undefined, loading: query.isFetching, reload }
}
