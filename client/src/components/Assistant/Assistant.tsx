import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowClockwise,
  ArrowLeft,
  Cake,
  CheckCircle,
  Clock,
  DiceFive,
  MapPin,
  PaperPlaneRight,
  Receipt,
  Tag,
  Users,
  X,
} from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import { useAuth } from '../../context/AuthContext'
import {
  assistantApi,
  type AssistantGameCard,
  type AssistantPendingAction,
} from '../../lib/endpoints'
import { ApiError } from '../../lib/api'
import { formatPrice } from '../../lib/format'
import { locale } from '../../lib/i18n'
import face from '../../assets/kareem/face.webp'
import faceThink from '../../assets/kareem/face-think.webp'
import imgIdea from '../../assets/kareem/idea.webp'
import imgHello from '../../assets/kareem/hello.webp'
import imgJump from '../../assets/kareem/jump.webp'
import './Assistant.css'

/* ═══════════════════════════════════════════════════════════════════════
   كريم: محادثة المساعد بهوية كرت ونرد.
   - الموبايل: شاشة كاملة. اللابتوب: لوحة 410px بزاوية الصفحة (الصفحة بتضل شغّالة).
   - المحادثة محفوظة بهالتبويب (sessionStorage) لحتى ما تضيع لما تسكّر أو تتنقّل.
   - الألعاب يلي بيرشّحها كريم بتجي من الباك إند بـ games[] وبتنعرض ككروت.
   ═══════════════════════════════════════════════════════════════════════ */

type OrderState = 'open' | 'done' | 'closed'

type Item =
  | { id: string; kind: 'me'; text: string }
  | { id: string; kind: 'text'; text: string }
  | { id: string; kind: 'games'; games: AssistantGameCard[] }
  | { id: string; kind: 'order'; pending: AssistantPendingAction; expiresAt: number; state: OrderState }
  | { id: string; kind: 'win'; orderId?: number; message: string }
  | { id: string; kind: 'error'; text: string; retry?: string }

type Turn = { role: 'user' | 'assistant'; content: string }

const STORE_KEY = 'kareem-chat-v1'
const REOPEN_KEY = 'kareem-reopen'
/** نفس نص الباك إند لما النموذج مو متاح (RETRY_LATER_MESSAGE) */
const MODEL_DOWN = 'حاول بعد قليل 🙏'
const MAX_TURN_CHARS = 800

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

function loadItems(): Item[] {
  try {
    const raw = sessionStorage.getItem(STORE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Item[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * السيرفر ما بيحفظ المحادثة: منبعتله آخر الأدوار. الكروت بتنضاف كسطر لرد كريم
 * لحتى يعرف شو عرض، والأدوار المتتالية من نفس الطرف بتنضم.
 */
function toHistory(items: Item[]): Turn[] {
  const out: Turn[] = []
  const push = (role: Turn['role'], content: string) => {
    const last = out[out.length - 1]
    if (last && last.role === role) last.content = `${last.content}\n${content}`
    else out.push({ role, content })
  }
  for (const it of items) {
    if (it.kind === 'me') push('user', it.text)
    else if (it.kind === 'text') push('assistant', it.text)
    else if (it.kind === 'games') push('assistant', `(الكروت يلي انعرضت: ${it.games.map((g) => g.name).join('، ')})`)
    else if (it.kind === 'win') push('assistant', it.message)
  }
  return out.slice(-10).map((t) => ({ role: t.role, content: [...t.content].slice(0, MAX_TURN_CHARS).join('') }))
}

/** «6 كانون الأول» بدون السنة */
const dayMonth = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(`${locale()}-u-nu-latn`, { day: 'numeric', month: 'long' })
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

interface Props {
  open: boolean
  onClose: () => void
}

export default function Assistant({ open, onClose }: Props) {
  const { t, language } = usePreferences()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [items, setItems] = useState<Item[]>(loadItems)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const bodyRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const isMobile = () => window.matchMedia('(max-width: 767px)').matches

  // حفظ المحادثة بهالتبويب
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(items.slice(-40)))
    } catch {
      /* التخزين ممتلئ أو ممنوع: المحادثة بتضل بالذاكرة */
    }
  }, [items])

  // نزول لآخر رسالة
  useEffect(() => {
    const el = bodyRef.current
    if (el && open) el.scrollTop = el.scrollHeight
  }, [items, busy, open])

  // تركيز الحقل عند الفتح (باللابتوب بس، بالموبايل الكيبورد بيغطي الشاشة)
  useEffect(() => {
    if (open && user && !isMobile()) inputRef.current?.focus()
  }, [open, user])

  // عدّاد صلاحية الطلب المعلّق
  const hasOpenOrder = items.some((i) => i.kind === 'order' && i.state === 'open')
  useEffect(() => {
    if (!hasOpenOrder) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [hasOpenOrder])

  // صور الألعاب يلي انعرضت، لنستعملها بملخص الطلب
  const covers = useMemo(() => {
    const map = new Map<number, string | null>()
    for (const it of items) if (it.kind === 'games') for (const g of it.games) map.set(g.game_id, g.image_url)
    return map
  }, [items])

  const lastKareem = (() => {
    for (let i = items.length - 1; i >= 0; i--) if (items[i].kind !== 'me') return items[i]
    return undefined
  })()

  const go = (path: string) => {
    if (isMobile()) onClose()
    navigate(path)
  }

  const send = async (raw: string, base: Item[] = items) => {
    const text = [...raw.trim()].slice(0, MAX_TURN_CHARS).join('')
    if (!text || busy || !user) return
    const history = toHistory(base)
    setItems([...base.filter((i) => i.kind !== 'error'), { id: uid(), kind: 'me', text }])
    setInput('')
    setBusy(true)
    try {
      const res = await assistantApi.chat(text, history)
      const reply = (res.reply || '').trim()
      setItems((prev) => {
        if (reply === MODEL_DOWN && !res.games?.length && !res.pending_action) {
          return [...prev, { id: uid(), kind: 'error', text: t(MODEL_DOWN, 'Try again in a moment 🙏'), retry: text }]
        }
        // طلب جديد (أو نفس الطلب المعلّق) بيحل محل أي ملخص مفتوح قبله
        let next: Item[] = res.pending_action ? prev.filter((i) => !(i.kind === 'order' && i.state === 'open')) : [...prev]
        next = [...next, { id: uid(), kind: 'text', text: reply || t('ما قدرت جاوب هلأ، جرّب تسأل بطريقة تانية.', "I couldn't answer that, try asking another way.") }]
        if (res.games?.length) next.push({ id: uid(), kind: 'games', games: res.games.slice(0, 3) })
        if (res.pending_action) {
          next.push({
            id: uid(),
            kind: 'order',
            pending: res.pending_action,
            expiresAt: Date.now() + Math.max(0, res.pending_action.expires_in_seconds) * 1000,
            state: 'open',
          })
        }
        return next
      })
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      const msg =
        status === 429
          ? t('عم تحكي أسرع مني 😅 استنى دقيقة وجرّب.', "You're faster than me 😅 wait a minute and try again.")
          : status === 401
            ? t('انتهت جلستك، سجّل دخول من جديد لنكمل.', 'Your session ended, sign in again to continue.')
            : t(MODEL_DOWN, 'Try again in a moment 🙏')
      setItems((prev) => [...prev, { id: uid(), kind: 'error', text: msg, retry: status === 401 ? undefined : text }])
    } finally {
      setBusy(false)
    }
  }

  const retry = (text: string) => {
    // منشيل الخطأ والرسالة يلي فشلت، ومنبعتها من جديد
    const base = items.filter((i) => i.kind !== 'error')
    const lastMe = base.map((i) => i.kind).lastIndexOf('me')
    send(text, lastMe >= 0 ? base.slice(0, lastMe) : base)
  }

  const setOrder = (id: string, state: OrderState) =>
    setItems((prev) => prev.map((i) => (i.id === id && i.kind === 'order' ? { ...i, state } : i)))

  const confirm = async (item: Extract<Item, { kind: 'order' }>) => {
    if (busy) return
    setBusy(true)
    try {
      const res = await assistantApi.confirm(item.pending.draft_id)
      if (res.status === 'created') {
        setOrder(item.id, 'done')
        setItems((prev) => [...prev, { id: uid(), kind: 'win', orderId: res.order?.id, message: res.message }])
      } else {
        setOrder(item.id, 'closed')
        setItems((prev) => [...prev, { id: uid(), kind: 'text', text: res.message }])
      }
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      setItems((prev) => [
        ...prev,
        {
          id: uid(),
          kind: 'error',
          text:
            status === 429
              ? t('ضغطت كتير بسرعة 😅 استنى دقيقة وجرّب.', 'Too many taps 😅 wait a minute and try again.')
              : t('ما قدرت أكّد الطلب هلأ. جرّب كمان شوي.', "I couldn't confirm the order now. Try again shortly."),
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (item: Extract<Item, { kind: 'order' }>) => {
    if (busy) return
    setBusy(true)
    try {
      const res = await assistantApi.cancel(item.pending.draft_id)
      setItems((prev) => [...prev.filter((i) => i.id !== item.id), { id: uid(), kind: 'text', text: res.message }])
    } catch {
      setItems((prev) => [
        ...prev,
        { id: uid(), kind: 'error', text: t('ما قدرت ألغي هلأ. جرّب كمان شوي.', "I couldn't cancel now. Try again shortly.") },
      ])
    } finally {
      setBusy(false)
    }
  }

  const newChat = () => {
    // الطلب المعلّق ما إلو لزوم بمحادثة جديدة
    for (const i of items) if (i.kind === 'order' && i.state === 'open') assistantApi.cancel(i.pending.draft_id).catch(() => {})
    setItems([])
    setInput('')
  }

  const toLogin = (path: '/login' | '/register') => {
    sessionStorage.setItem(REOPEN_KEY, '1')
    const next = encodeURIComponent(location.pathname + location.search)
    go(path === '/login' ? `/login?next=${next}` : `/register?next=${next}`)
  }

  /* ─────────────── النصوص ─────────────── */
  const starters: [label: string, message: string][] = [
    [t('👨‍👩‍👧 لعبة للعيلة', '👨‍👩‍👧 Family game'), t('بدي لعبة للعيلة', 'I want a family game')],
    [t('🎉 سهرة مع الشباب', '🎉 Night with friends'), t('بدي لعبة لسهرة مع الشباب', 'I want a game for a night with friends')],
    [t('💑 شي لشخصين', '💑 For two'), t('بدي لعبة لشخصين', 'I want a game for two')],
    [t('🔥 شو الأكثر طلب؟', '🔥 Most rented?'), t('شو الألعاب الأكثر طلب؟', 'Which games are rented the most?')],
    [t('⭐ الأعلى تقييم', '⭐ Top rated'), t('شو الألعاب الأعلى تقييم؟', 'Which games are rated the highest?')],
    [t('📦 كيف بستأجر؟', '📦 How do I rent?'), t('كيف بستأجر لعبة؟', 'How do I rent a game?')],
  ]
  const quick: [label: string, message: string][] = [
    [t('🔄 غيرهن', '🔄 Others'), t('اقترح ألعاب غيرهن', 'Suggest other games')],
    [t('💸 أرخص', '💸 Cheaper'), t('بدي شي أرخص', 'Something cheaper')],
    [t('⏱ أقصر', '⏱ Shorter'), t('بدي شي أقصر', 'Something shorter')],
  ]
  const days = (n: number) =>
    language === 'ar' ? (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`) : `${n} day${n === 1 ? '' : 's'}`

  /* ─────────────── الأجزاء ─────────────── */
  const gameCard = (g: AssistantGameCard) => {
    const rentText = language === 'ar' ? `بدي استأجر «${g.name}»` : `I want to rent «${g.name}»`
    return (
      <div
        key={g.game_id}
        className="kc-game"
        role="link"
        tabIndex={0}
        onClick={() => go(`/games/${g.game_id}`)}
        onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && go(`/games/${g.game_id}`)}
      >
        <div className="kc-game-cover">
          {g.image_url ? <img src={g.image_url} alt="" loading="lazy" /> : <DiceFive size={30} weight="duotone" />}
        </div>
        <div className="kc-game-info">
          <div className="kc-game-top">
            <span className="kc-game-name" dir="auto">{g.name}</span>
            {g.available_quantity === 1 ? (
              <span className="kc-stock kc-stock--low">{t('آخر وحدة', 'Last one')}</span>
            ) : (
              <span className="kc-stock">{t(`${g.available_quantity} متوفرة`, `${g.available_quantity} available`)}</span>
            )}
          </div>
          {g.reason && (
            <div className="kc-game-why" dir="auto">
              {g.reason}
            </div>
          )}
          <div className="kc-game-meta">
            <span>
              <Users size={15} weight="bold" />
              {g.min_players === g.max_players ? g.min_players : `${g.min_players}–${g.max_players}`}
            </span>
            <span>
              <Clock size={15} weight="bold" />
              {t(`${g.play_duration_minutes} د`, `${g.play_duration_minutes} min`)}
            </span>
            <span>
              <Cake size={15} weight="bold" />
              {g.min_age}+
            </span>
          </div>
          <div className="kc-game-bottom">
            <span className="kc-price">
              {formatPrice(g.rental_price_per_day)}
              <small>{t('/يوم', '/day')}</small>
            </span>
            <button
              type="button"
              className="kc-game-go"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation()
                send(rentText)
              }}
            >
              {t('احجزها', 'Rent it')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const orderCard = (item: Extract<Item, { kind: 'order' }>) => {
    const s = item.pending.summary
    const left = item.expiresAt - now
    const expired = item.state === 'open' && left <= 0
    const done = item.state === 'done'
    const purchase = s.order_type === 'PURCHASE'
    const discount = Number(s.discount ?? 0)
    return (
      <div className={`kc-order${done ? ' kc-order--done' : ''}${item.state === 'closed' || expired ? ' kc-order--off' : ''}`}>
        <div className="kc-order-head">
          {done ? <CheckCircle size={22} weight="duotone" /> : <Receipt size={22} weight="duotone" />}
          <b>{done ? t('تأكّد الطلب', 'Order confirmed') : purchase ? t('طلب شراء', 'Purchase order') : t('طلب إيجار', 'Rental order')}</b>
          {item.state === 'open' && !expired && <span className="kc-timer">⏳ {mmss(left)}</span>}
        </div>
        <div className="kc-order-body">
          {(s.items ?? []).map((line, i) => {
            const cover = line.game_id != null ? covers.get(line.game_id) : null
            return (
              <div key={i} className="kc-order-line">
                <div className="kc-order-cover">{cover ? <img src={cover} alt="" /> : <DiceFive size={20} weight="duotone" />}</div>
                <div className="kc-order-what">
                  <b>
                    {line.name} ×{line.quantity}
                  </b>
                  {!purchase && line.rental_days != null && (
                    <span>
                      {days(line.rental_days)}
                      {line.start_date ? ` · ${t('من', 'from')} ${dayMonth(line.start_date)}` : ''}
                    </span>
                  )}
                </div>
                {line.line_total != null && <span className="kc-order-value">{formatPrice(line.line_total)}</span>}
              </div>
            )
          })}
          {s.address && (
            <div className="kc-order-row">
              <MapPin size={18} />
              <span>{s.address}</span>
            </div>
          )}
          {(s.coupon_code || discount > 0) && (
            <div className="kc-order-row">
              <Tag size={18} />
              <span>
                {s.coupon_code ? `${t('كوبون', 'Coupon')} ${s.coupon_code}` : ''}
                {discount > 0 ? `${s.coupon_code ? ' · ' : ''}${t('خصم', 'Discount')} ${formatPrice(discount)}` : ''}
              </span>
            </div>
          )}
          {s.total != null && (
            <div className="kc-order-total">
              <span>{t('المجموع', 'Total')}</span>
              <b>{formatPrice(s.total)}</b>
            </div>
          )}
        </div>
        {item.state === 'open' && (
          <div className="kc-order-actions">
            {expired ? (
              <div className="kc-order-note">
                {t('انتهت صلاحية الطلب، اطلب من كريم يجهّزه من جديد.', 'This order expired; ask Kareem to prepare it again.')}
              </div>
            ) : (
              <>
                <button type="button" className="kc-btn-gold" disabled={busy} onClick={() => confirm(item)}>
                  <CheckCircle size={22} weight="bold" />
                  {t('تأكيد الطلب', 'Confirm order')}
                </button>
                <button type="button" className="kc-btn-ghost" disabled={busy} onClick={() => cancel(item)}>
                  {t('إلغاء', 'Cancel')}
                </button>
                <div className="kc-order-note">{t('ما بينعمل الطلب قبل ما تضغط تأكيد.', 'Nothing is ordered until you press confirm.')}</div>
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  const kareemRow = (key: string, content: ReactNode, opts: { wide?: boolean; cont?: boolean; think?: boolean } = {}) => (
    <div key={key} className={`kc-row kc-row--k${opts.wide ? ' kc-row--wide' : ''}${opts.cont ? ' kc-row--cont' : ''}`}>
      {!opts.wide && (
        <span className="kc-av kc-av--sm">
          <img src={opts.think ? faceThink : face} alt="" />
        </span>
      )}
      <div className="kc-col">{content}</div>
    </div>
  )

  const renderItem = (it: Item, i: number) => {
    const nextIsKareem = items[i + 1] && items[i + 1].kind !== 'me'
    switch (it.kind) {
      case 'me':
        return (
          <div key={it.id} className="kc-row kc-row--me">
            <div className="kc-bubble">
              <span dir="auto">{it.text}</span>
            </div>
          </div>
        )
      case 'text':
        return kareemRow(
          it.id,
          <div className="kc-bubble">
            <span dir="auto">{it.text}</span>
          </div>,
          { cont: !!nextIsKareem },
        )
      case 'games':
        return kareemRow(
          it.id,
          <>
            <div className="kc-games">{it.games.map(gameCard)}</div>
            {it === lastKareem && !busy && (
              <div className="kc-chips">
                {quick.map(([label, message]) => (
                  <button key={label} type="button" className="kc-chip" onClick={() => send(message)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </>,
          { wide: true },
        )
      case 'order':
        return kareemRow(it.id, orderCard(it), { wide: true })
      case 'win':
        return kareemRow(
          it.id,
          <div className="kc-win">
            <img src={imgJump} alt="" />
            <b>
              {it.orderId
                ? t(`انعمل الطلب #${it.orderId} 🎉`, `Order #${it.orderId} is placed 🎉`)
                : t('انعمل الطلب 🎉', 'Your order is placed 🎉')}
            </b>
            <p>{it.message}</p>
            <button type="button" className="kc-btn-gold" onClick={() => go(it.orderId ? `/orders/${it.orderId}` : '/orders')}>
              {t('تابع طلبي', 'Track my order')}
              <ArrowLeft size={18} weight="bold" className="dir-flip" />
            </button>
          </div>,
          { wide: true },
        )
      case 'error':
        return kareemRow(
          it.id,
          <>
            <div className="kc-bubble kc-bubble--err">{it.text}</div>
            {it.retry && !busy && (
              <div className="kc-chips">
                <button type="button" className="kc-chip" onClick={() => retry(it.retry!)}>
                  {t('↻ جرّب مرة تانية', '↻ Try again')}
                </button>
              </div>
            )}
          </>,
        )
    }
  }

  const guest = !user
  const empty = items.length === 0

  return (
    // Escape بيسكّر المحادثة من أي عنصر جواها (تنقّل كيبورد مكمّل، مو بديل عن زر الإغلاق)
    <div
      className={`kc${open ? ' kc--open' : ''}`}
      role="dialog"
      aria-modal={false}
      aria-label={t('محادثة كريم', 'Chat with Kareem')}
      hidden={!open}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="kc-head">
        <div className="kc-who">
          <span className="kc-av">
            <img src={face} alt="" />
            <i className="kc-online" />
          </span>
          <div>
            <div className="kc-name">{t('كريم', 'Kareem')}</div>
            <div className="kc-status">
              <i />
              {t('رفيق اللعب · متصل', 'Your game buddy · online')}
            </div>
          </div>
        </div>
        {!guest && !empty && (
          <button type="button" className="kc-icon-btn" onClick={newChat} disabled={busy} title={t('محادثة جديدة', 'New chat')} aria-label={t('محادثة جديدة', 'New chat')}>
            <ArrowClockwise size={22} />
          </button>
        )}
        <button type="button" className="kc-icon-btn" onClick={onClose} title={t('إغلاق', 'Close')} aria-label={t('إغلاق', 'Close')}>
          <X size={22} />
        </button>
      </div>

      <div className="kc-body" ref={bodyRef}>
        {guest || empty ? (
          <div className="kc-hero">
            <img src={guest ? imgHello : imgIdea} alt="" />
            <h3>{guest ? t('أهلين! أنا كريم 👋', "Hi! I'm Kareem 👋") : t('أهلين، أنا كريم 🎲', "Hi, I'm Kareem 🎲")}</h3>
            <p>
              {guest
                ? t('سجّل دخول لنحكي: هيك بقدر جهّزلك الطلب وتتابعه من حسابك.', 'Sign in so we can chat: then I can prepare your order and you can track it.')
                : t('قلّي مين معك الليلة وكم وقت عندكم، وأنا بلاقيلكم اللعبة.', "Tell me who's playing tonight and how much time you have, and I'll find the game.")}
            </p>
            {guest ? (
              <div className="kc-hero-acts">
                <button type="button" className="kc-btn-gold" onClick={() => toLogin('/login')}>
                  {t('سجّل دخول', 'Sign in')}
                </button>
                <button type="button" className="kc-btn-ghost" onClick={() => toLogin('/register')}>
                  {t('حساب جديد', 'New account')}
                </button>
              </div>
            ) : (
              <div className="kc-chips kc-chips--center">
                {starters.map(([label, message]) => (
                  <button key={label} type="button" className="kc-chip" disabled={busy} onClick={() => send(message)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="kc-log">
            <div className="kc-day">{t('اليوم', 'Today')}</div>
            {items.map(renderItem)}
            {busy &&
              kareemRow(
                'typing',
                <div className="kc-bubble">
                  <span className="kc-typing">
                    <span className="kc-dice">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>{t('كريم عم يدوّر…', 'Kareem is looking…')}</span>
                  </span>
                </div>,
                { think: true },
              )}
          </div>
        )}
      </div>

      <form
        className="kc-composer"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <div className="kc-field">
          <input
            ref={inputRef}
            type="text"
            className="kc-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={guest ? t('سجّل دخول لتحكي مع كريم', 'Sign in to chat with Kareem') : t('اكتب لكريم…', 'Message Kareem…')}
            maxLength={MAX_TURN_CHARS}
            disabled={guest}
            enterKeyHint="send"
          />
          <button type="submit" className="kc-send" disabled={guest || busy || !input.trim()} aria-label={t('إرسال', 'Send')}>
            <PaperPlaneRight size={22} weight="fill" />
          </button>
        </div>
        <div className="kc-note">{t('كريم مساعد ذكي وممكن يغلط · ما في طلب بدون تأكيدك', 'Kareem is an AI helper and can be wrong · no order without your confirm')}</div>
      </form>
    </div>
  )
}
