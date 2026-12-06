import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { GameListItem, OrderType } from '../lib/types'
import { favoritesApi, gamesApi } from '../lib/endpoints'

// السلة محفوظة بـ localStorage مفصولين بالـ userId.
// مفتاح الزائر: 'kart-cart:guest' — مفتاح المستخدم: 'kart-cart:42'
// عند تسجيل الدخول: سلة ومفضلة الزائر بينضمّوا لحساب المستخدم، ونسخة الزائر بتتفضى.
// عند الخروج: بيانات الحساب بتضل محفوظة إلو، والزائر بيبلش بسلة ومفضلة فاضيين (اتفاق أحمد وهمام، 3 كانون الأول).
// عند الدفع تُفرغ السلة عبر clearMode من Checkout.
//
// المفضلة: للزائر/الأدمن محلية (localStorage). للزبون المسجل مصدرها السيرفر
// (POST/DELETE /favorites/:id)، مع دمج أولوي للمحلي عند أول دخول ثم مزامنة دائمة.

export interface CartItem {
  key: string
  gameId: number
  mode: OrderType
  quantity: number
  /** أيام الإيجار (1..30)، بتنتجاهل للشراء */
  days: number
  /** تاريخ التوصيل (YYYY-MM-DD)، للإيجار فقط */
  deliveryDate?: string
  /** عنوان توصيل هاللعبة (كل لعبة ممكن تنتوصل لعنوان) */
  address?: string
  name: string
  image: string | null
  rentPrice: string
  buyPrice: string
  /** أقصى كمية = النسخ المتوفرة من اللعبة وقت الإضافة (99 إذا ما منعرف) */
  maxQty?: number
}

export type CartGame = Pick<GameListItem, 'id' | 'name' | 'primary_image_url' | 'rental_price_per_day' | 'purchase_price'> & {
  available_quantity?: number
}

/** أقصى كمية بالسلة: النسخ المتوفرة (بين 1 و99)، أو 99 إذا السيرفر ما بعتها */
export const maxQtyOf = (available?: number) =>
  typeof available === 'number' && Number.isFinite(available) ? Math.max(1, Math.min(99, available)) : 99

interface CartValue {
  items: CartItem[]
  count: number
  add: (game: CartGame, mode: OrderType, opts?: { quantity?: number; days?: number; deliveryDate?: string; address?: string }) => void
  update: (key: string, patch: Partial<Pick<CartItem, 'quantity' | 'days' | 'deliveryDate' | 'address'>>) => void
  /** عنوان التوصيل اللي كتبه الزبون بنافذة الإضافة (بينعبّى فيه الدفع وبيتعدّل بالسلة) */
  address: string
  setAddress: (v: string) => void
  remove: (key: string) => void
  clearMode: (mode: OrderType) => void
  /** بيجيب النسخ المتوفرة والصورة من جديد لكل لعبة بالسلة وبينقّص الكمية الزايدة؛ بيرجّع اللي تنقّص */
  refreshStock: (signal?: AbortSignal) => Promise<{ name: string; quantity: number }[]>
  favorites: number[]
  isFavorite: (gameId: number) => boolean
  toggleFavorite: (gameId: number) => void
}

function storageKey(base: string, userId: number | null) {
  return `${base}:${userId ?? 'guest'}`
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export const MAX_RENTAL_DAYS = 30
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n) || min))

const CartContext = createContext<CartValue | null>(null)

interface CartProviderProps {
  children: ReactNode
  userId: number | null
  /** الزبون المسجل بس (مو الأدمن) — عنده مفضلة على السيرفر */
  isCustomer: boolean
}

export function CartProvider({ children, userId, isCustomer }: CartProviderProps) {
  const cartKey = storageKey('kart-cart', userId)
  const favKey  = storageKey('kart-favorites', userId)

  const addrKey = storageKey('kart-address', userId)
  const addrKeyRef = useRef(addrKey)
  addrKeyRef.current = addrKey
  const [address, setAddressState] = useState<string>(() => readJson<string>(addrKey, ''))
  const setAddress = useCallback((v: string) => {
    setAddressState(v)
    try { localStorage.setItem(addrKeyRef.current, JSON.stringify(v)) } catch { /* تخزين ممنوع */ }
  }, [])
  const [items,     setItems]     = useState<CartItem[]>(() => readJson<CartItem[]>(cartKey, []))
  const [favorites, setFavorites] = useState<number[]>(() => readJson<number[]>(favKey, []))
  /** true بعد ما تصير المفضلة متزامنة مع السيرفر */
  const [serverFavs, setServerFavs] = useState(false)
  const serverFavsRef = useRef(false)
  serverFavsRef.current = serverFavs
  /** المستخدم بالرندر السابق (undefined = أول تحميل)، لنعرف إذا صار دخول أو خروج */
  const prevUser = useRef<number | null | undefined>(undefined)
  /** مفضلة الزائر اللي انضمّت عند الدخول وبدها تنبعت للسيرفر */
  const guestFavs = useRef<number[]>([])

  // عند تغيير المستخدم (login/logout) نحمّل بياناته من localStorage
  useEffect(() => {
    const prev = prevUser.current
    prevUser.current = userId
    // العنوان: بينحمّل لحساب المستخدم، وإذا فاضي بياخد عنوان الزائر
    setAddressState(readJson<string>(addrKey, '') || (userId !== null ? readJson<string>(storageKey('kart-address', null), '') : ''))
    const guestCart = storageKey('kart-cart', null)
    const guestFav = storageKey('kart-favorites', null)
    if (userId !== null && prev === null) {
      // دخول: اللي اختاره كزائر بينضاف لحسابه (ما بيضيع لما يسجّل دخول ليكمّل الطلب)
      const mine = readJson<CartItem[]>(cartKey, [])
      const fromGuest = readJson<CartItem[]>(guestCart, []).filter((g) => !mine.some((i) => i.key === g.key))
      const myFavs = readJson<number[]>(favKey, [])
      const newFavs = readJson<number[]>(guestFav, []).filter((id) => !myFavs.includes(id))
      setItems([...mine, ...fromGuest])
      setFavorites([...myFavs, ...newFavs])
      guestFavs.current = newFavs
      localStorage.removeItem(guestCart)
      localStorage.removeItem(guestFav)
    } else if (userId === null && prev != null) {
      // خروج: الزائر ما بيشوف شي من الحساب اللي طلع منه
      localStorage.removeItem(guestCart)
      localStorage.removeItem(guestFav)
      setItems([])
      setFavorites([])
    } else {
      setItems(readJson<CartItem[]>(cartKey, []))
      setFavorites(readJson<number[]>(favKey, []))
    }
    setServerFavs(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, favKey])

  // مزامنة المفضلة مع السيرفر (زبون مسجل)
  useEffect(() => {
    if (!isCustomer || !userId) return
    let cancelled = false
    ;(async () => {
      try {
        const serverIds = await favoritesApi.list()
        const syncedKey = `kart-fav-synced:${userId}`
        // أول دخول: كل المفضلة المحلية. بعدها: بس اللي جابها من وقت كان زائر
        const local = localStorage.getItem(syncedKey) ? guestFavs.current : readJson<number[]>(favKey, [])
        const missing = [...new Set([...local, ...guestFavs.current])].filter((id) => !serverIds.includes(id))
        for (const id of missing) {
          await favoritesApi.add(id).catch(() => undefined)
        }
        const merged = [...serverIds, ...missing]
        localStorage.setItem(syncedKey, '1')
        guestFavs.current = []
        if (cancelled) return
        setFavorites(merged)
        setServerFavs(true)
      } catch {
        // السيرفر مش متاح — ضل محلي
      }
    })()
    return () => { cancelled = true }
  }, [isCustomer, userId, favKey])

  useEffect(() => localStorage.setItem(cartKey, JSON.stringify(items)), [cartKey, items])
  useEffect(() => localStorage.setItem(favKey, JSON.stringify(favorites)), [favKey, favorites])

  const add = useCallback((game: CartGame, mode: OrderType, opts?: { quantity?: number; days?: number; deliveryDate?: string; address?: string }) => {
    if (opts?.address?.trim()) setAddress(opts.address.trim())
    const key = `${mode}-${game.id}`
    const days = clamp(opts?.days ?? 1, 1, MAX_RENTAL_DAYS)
    const maxQty = maxQtyOf(game.available_quantity)
    const quantity = clamp(opts?.quantity ?? 1, 1, maxQty)
    setItems((cur) => {
      const existing = cur.find((i) => i.key === key)
      if (existing) return cur.map((i) => (i.key === key ? { ...i, maxQty, quantity: Math.min(maxQty, i.quantity + quantity), days: mode === 'RENTAL' ? days : i.days, ...(mode === 'RENTAL' && opts?.deliveryDate ? { deliveryDate: opts.deliveryDate } : {}), ...(opts?.address?.trim() ? { address: opts.address.trim() } : {}) } : i))
      return [
        ...cur,
        {
          key,
          gameId: game.id,
          mode,
          quantity,
          days: mode === 'RENTAL' ? days : 1,
          ...(mode === 'RENTAL' && opts?.deliveryDate ? { deliveryDate: opts.deliveryDate } : {}),
          ...(opts?.address?.trim() ? { address: opts.address.trim() } : {}),
          name: game.name,
          image: game.primary_image_url,
          rentPrice: game.rental_price_per_day,
          buyPrice: game.purchase_price,
          maxQty,
        },
      ]
    })
  }, [setAddress])

  const update = useCallback((key: string, patch: Partial<Pick<CartItem, 'quantity' | 'days' | 'deliveryDate' | 'address'>>) => {
    setItems((cur) =>
      cur.map((i) =>
        i.key !== key
          ? i
          : {
              ...i,
              ...(patch.quantity !== undefined ? { quantity: clamp(patch.quantity, 1, i.maxQty ?? 99) } : {}),
              ...(patch.days !== undefined ? { days: clamp(patch.days, 1, MAX_RENTAL_DAYS) } : {}),
              ...(patch.deliveryDate !== undefined ? { deliveryDate: patch.deliveryDate } : {}),
              ...(patch.address !== undefined ? { address: patch.address } : {}),
            },
      ),
    )
  }, [])

  const remove = useCallback((key: string) => setItems((cur) => cur.filter((i) => i.key !== key)), [])
  const clearMode = useCallback((mode: OrderType) => setItems((cur) => cur.filter((i) => i.mode !== mode)), [])

  // النسخ المتوفرة بتتغير بعد الإضافة، وسلات قديمة انحفظت قبل حد الكمية (أو من صفحة اللعبة بدونه)
  // أو قبل ما تنرفع صورة اللعبة. فمنسأل السيرفر عن كل لعبة بالسلة: منقص الكمية لحد المتوفر
  // ومنحدّث الصورة.
  const itemsRef = useRef(items)
  itemsRef.current = items
  const refreshStock = useCallback(async (signal?: AbortSignal) => {
    const ids = [...new Set(itemsRef.current.map((i) => i.gameId))]
    const stock = new Map<number, number>()
    const images = new Map<number, string>()
    await Promise.all(
      ids.map(async (id) => {
        try {
          const g = (await gamesApi.get(id, signal)) as {
            available_quantity?: number
            media?: { url: string; media_type: string; is_primary: boolean }[]
          } | null
          if (typeof g?.available_quantity === 'number') stock.set(id, g.available_quantity)
          const pics = (g?.media ?? []).filter((m) => m.media_type === 'IMAGE')
          const pic = (pics.find((m) => m.is_primary) ?? pics[0])?.url
          if (pic) images.set(id, pic)
        } catch {
          // ما قدرنا نعرف: منخليها متل ما هي، والسيرفر بيرفض الزايد وقت الطلب
        }
      }),
    )
    if (signal?.aborted || (stock.size === 0 && images.size === 0)) return []
    const capOf = (i: CartItem) => {
      const available = stock.get(i.gameId)
      return available === undefined ? undefined : maxQtyOf(available)
    }
    const reduced = itemsRef.current.flatMap((i) => {
      const maxQty = capOf(i)
      return maxQty !== undefined && i.quantity > maxQty ? [{ name: i.name, quantity: maxQty }] : []
    })
    setItems((cur) => {
      const next = cur.map((i) => {
        const maxQty = capOf(i) ?? i.maxQty
        const quantity = maxQty === undefined ? i.quantity : Math.min(i.quantity, maxQty)
        const image = images.get(i.gameId) ?? i.image
        return maxQty === i.maxQty && quantity === i.quantity && image === i.image ? i : { ...i, maxQty, quantity, image }
      })
      return next.every((i, n) => i === cur[n]) ? cur : next
    })
    return reduced
  }, [])

  const toggleFavorite = useCallback(
    (gameId: number) => {
      const wasFavorite = favorites.includes(gameId)
      // تحديث متفائل أول
      setFavorites((cur) =>
        cur.includes(gameId) ? cur.filter((x) => x !== gameId) : [...cur, gameId],
      )
      // زبون متزامن → منفيذها بالسيرفر مع rollback عند الفشل
      if (serverFavsRef.current) {
        ;(wasFavorite ? favoritesApi.remove(gameId) : favoritesApi.add(gameId)).catch(() => {
          setFavorites((cur) =>
            wasFavorite ? [...cur, gameId] : cur.filter((x) => x !== gameId),
          )
        })
      }
    },
    [favorites],
  )

  const value = useMemo<CartValue>(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      add,
      address,
      setAddress,
      update,
      remove,
      clearMode,
      refreshStock,
      favorites,
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite,
    }),
    [items, favorites, address, setAddress, add, update, remove, clearMode, refreshStock, toggleFavorite],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside CartProvider')
  return value
}
