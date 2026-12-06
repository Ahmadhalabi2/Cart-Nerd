import { useUndoSend } from '../../components/UndoSend/UndoSend'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CaretDown, MapPin } from '@phosphor-icons/react'
import { ErrorState, FormError } from '../../components/ui/ui'
import { CafeDetailSkeleton } from '../../components/ui/Skeleton'
import AuthModal from '../../components/AuthModal/AuthModal'
import { cafeReservationsApi, cafesApi } from '../../lib/endpoints'
import { gameImage, playersLabel } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { ApiError, errorMessage } from '../../lib/api'
import type { CafeAvailabilitySlot } from '../../lib/types'
import NotFound from '../NotFound/NotFound'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useAuth } from '../../context/AuthContext'
import DatePicker from '../../components/ui/DatePicker'
import './Cafes.css'

/** لعبة على رف المقهى (GET /cafes/:id → games). بعض الحقول ممكن ما توصل، فمنتعامل معها بحذر */
type ShelfGame = { id: number; name: string; status?: string; min_players?: number; max_players?: number; primary_image_url?: string | null }

const shelfPlayers = (g: ShelfGame) =>
  g.min_players && g.max_players ? playersLabel(g.min_players, g.max_players) : ''

export default function CafeDetails() {
  const { id = '' } = useParams()
  const { data: cafe, error, loading, reload } = useAsync((signal) => cafesApi.get(id, signal), [id])
  const { t } = usePreferences()

  usePageMeta(
    cafe?.name ?? t('المقهى', 'Café'),
    cafe
      ? t(
          `${cafe.name}: ${cafe.description ?? ''} شوف ألعاب المقهى على كرت ونرد.`,
          `${cafe.name}: ${cafe.description ?? ''} See this café's games on Kart W Nard.`,
        ).slice(0, 160)
      : undefined,
  )

  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return (
      <NotFound
        title={t('ما لقينا هالمقهى!', "We couldn't find this café!")}
        message={t(
          'يمكن ما عاد شريك معنا أو الرابط غلط. شوف باقي المقاهي اللي عندها ألعابنا.',
          'It may no longer be a partner, or the link is wrong. Check out the other cafés that have our games.',
        )}
        back={{ to: '/cafes', label: t('كل المقاهي', 'All cafés') }}
      />
    )
  }

  return (
    <div className="cd-page">
      <div className="cd-back-row">
        <Link to="/cafes" className="cd-back-link">
          <ArrowLeft size={14} className="dir-flip" />
          {t('الرجوع لكل المقاهي', 'Back to all cafés')}
        </Link>
      </div>

      {loading && !cafe ? (
        <CafeDetailSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : cafe ? (
        <div className="cd-layout" dir="rtl">
          {/* يمين: معلومات + ألعاب */}
          <aside className="cd-info">
            <div className="cd-info-card">
              <span className="cd-location-badge">
                <MapPin size={12} weight="fill" /> {cafe.address}
              </span>
              <h1 className="cd-cafe-name">{cafe.name}</h1>
              <p className="cd-cafe-hours">
                {t(
                  `يومياً ${cafe.opens_at} صباحاً - ${cafe.closes_at} ليلاً`,
                  `Daily ${cafe.opens_at} AM - ${cafe.closes_at} PM`,
                )}
                {cafe.games.length > 0 && (
                  <>
                    <span className="cd-tables-sep"> • </span>
                    <span className="cd-tables-badge">
                      {t(`${cafe.games.length} طاولة`, `${cafe.games.length} tables`)}
                    </span>
                  </>
                )}
              </p>
            </div>

            {cafe.description && <p className="cd-cafe-desc">{cafe.description}</p>}

            {cafe.games.length > 0 && (
              <div className="cd-games-section">
                <h2 className="cd-games-title">
                  {t('مكتبة الألعاب المتاحة بهذا المقهى:', 'Games library available at this café:')}
                </h2>
                <div className="cd-games-grid">
                  {cafe.games.map((g) => (
                    <Link key={g.id} to={`/games/${g.id}`} className="cd-game-item">
                      <img width={400} height={300} src={gameImage(g.primary_image_url)} alt={g.name} loading="lazy" />
                      <div className="cd-game-info">
                        <span className="cd-game-name">{g.name}</span>
                        <span className="cd-game-players">{shelfPlayers(g)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* يسار: نموذج الحجز */}
          <BookingForm cafe={cafe} />
        </div>
      ) : null}
    </div>
  )
}

/* ══════════════════════════════════════════
   Custom Dropdown
══════════════════════════════════════════ */
interface DropdownOption { value: string; label: string }

function Dropdown({
  options,
  value,
  onChange,
  placeholder,
}: {
  options: DropdownOption[]
  value: string
  onChange: (v: string) => void
  placeholder: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div className="cd-dropdown" ref={ref}>
      <button
        type="button"
        className={`cd-dropdown-btn${open ? ' open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selected ? '' : 'cd-dropdown-placeholder'}>
          {selected ? selected.label : placeholder}
        </span>
        <CaretDown size={14} weight="bold" className={`cd-dropdown-caret${open ? ' flipped' : ''}`} />
      </button>

      {open && (
        <ul className="cd-dropdown-list" role="listbox">
          {options.map((o) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              className={`cd-dropdown-item${o.value === value ? ' active' : ''}`}
              onMouseDown={() => { onChange(o.value); setOpen(false) }}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════
   نموذج الحجز — مربوط بالسيرفر:
   GET  /cafes/:cafeId/games/:gameId/availability?date=  (الأوقات المتاحة)
   POST /cafes/:cafeId/games/:gameId/reservations        (حجز ومؤكد فوراً)
   الاثنين بدهم جلسة زبون، فالأوقات بتظهر بس بعد تسجيل الدخول.
══════════════════════════════════════════ */
interface BookingConfirm {
  bookingId: string
  cafeName: string
  gameName: string
  date: string
  slot: string
  players: number
  name: string
}

function BookingForm({ cafe }: { cafe: Awaited<ReturnType<typeof cafesApi.get>> }) {
  const { t } = usePreferences()
  const { user, isAdmin, loading: authLoading } = useAuth()
  const [selectedGame, setSelectedGame] = useState('')
  const [players, setPlayers] = useState(4)
  const [date, setDate] = useState('')
  const [slot, setSlot] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [slots, setSlots] = useState<CafeAvailabilitySlot[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsNote, setSlotsNote] = useState<string | null>(null)
  /* بيزيد بعد 409 (الوقت انحجز) لنرجع نجيب الأوقات من جديد */
  const [slotsNonce, setSlotsNonce] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [confirm, setConfirm] = useState<BookingConfirm | null>(null)
  const closeAuth = useCallback(() => setAuthOpen(false), [])

  const canBook = !!user && !isAdmin
  const customerOnly = t(
    'حجز الألعاب بالمقاهي لحسابات الزبائن بس. إذا داخل بحساب إدارة، سجّل دخول بحساب زبون.',
    'Café bookings are for customer accounts only. If you are signed in as an admin, sign in with a customer account.',
  )

  /* بنعبّي الاسم والموبايل من الحساب، وفيك تغيّرهن */
  useEffect(() => {
    if (!user) return
    setName((n) => n || user.name || '')
    setPhone((p) => p || user.phone || '')
  }, [user])

  /* بس الألعاب اللي على رف المقهى، والموقوفة لأ */
  const shelfGames: ShelfGame[] = (cafe.games ?? []).filter((g: ShelfGame) => !g.status || g.status === 'ACTIVE')
  const today = new Date().toISOString().split('T')[0]

  const gameOptions: DropdownOption[] = shelfGames.map((g) => ({
    value: String(g.id),
    label: shelfPlayers(g) ? `${g.name} (${shelfPlayers(g)})` : g.name,
  }))

  /* الأوقات المتاحة: بتنطلب كل ما تغيّرت اللعبة أو التاريخ */
  useEffect(() => {
    setSlot('')
    setSlots([])
    setSlotsNote(null)
    if (!canBook || !selectedGame || !date) {
      setSlotsLoading(false)
      return
    }
    const controller = new AbortController()
    setSlotsLoading(true)
    cafeReservationsApi
      .availability(cafe.id, Number(selectedGame), date, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setSlots(list)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        if (err instanceof ApiError && err.status === 401) {
          setAuthOpen(true)
          setSlotsNote(t('سجّل دخول لتشوف الأوقات المتاحة.', 'Sign in to see the available times.'))
        } else if (err instanceof ApiError && err.status === 403) {
          setSlotsNote(customerOnly)
        } else if (err instanceof ApiError && err.status === 404) {
          setSlotsNote(t('هاللعبة مو متاحة للحجز بهالمقهى هلق.', "This game can't be booked at this café right now."))
        } else {
          setSlotsNote(errorMessage(err))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false)
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cafe.id, selectedGame, date, canBook, slotsNonce])

  const undo = useUndoSend()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!user) {
      setAuthOpen(true)
      return
    }
    if (isAdmin) {
      setFormError(customerOnly)
      return
    }
    if (!selectedGame || !date || !slot || !name.trim() || !phone.trim() || players < 1) return
    const gameName = shelfGames.find((g) => String(g.id) === selectedGame)?.name ?? selectedGame
    const endTime = slots.find((s) => s.start_time === slot)?.end_time

    undo.start(() => void (async () => {
    setSubmitting(true)
    try {
      const created = await cafeReservationsApi.create(cafe.id, Number(selectedGame), {
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        players_count: players,
        date,
        start_time: slot,
      })
      setConfirm({
        bookingId: created?.id ? `#${created.id}` : '—',
        cafeName: cafe.name,
        gameName,
        date,
        slot: endTime ? `${slot} - ${endTime}` : slot,
        players,
        name: name.trim(),
      })
      window.scrollTo({ top: 0, behavior: 'instant' })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setFormError(t('انتهت جلستك، سجّل دخول وكمّل الحجز.', 'Your session ended. Sign in and finish the booking.'))
        setAuthOpen(true)
      } else if (err instanceof ApiError && err.status === 403) {
        setFormError(customerOnly)
      } else if (err instanceof ApiError && err.status === 409) {
        setFormError(t('هالوقت انحجز هلق! اختار وقت تاني من الأوقات المحدّثة.', 'That time was just taken! Pick another one from the updated times.'))
        setSlotsNonce((n) => n + 1)
      } else {
        setFormError(errorMessage(err))
      }
    } finally {
      setSubmitting(false)
    }
    })())
  }

  if (confirm) {
    return <BookingConfirmation confirm={confirm} onReset={() => { setConfirm(null); setSelectedGame(''); setDate(''); setSlot(''); setFormError(null) }} />
  }

  return (
    <>
    {undo.dialog}
    <form className="cd-booking-form" onSubmit={handleSubmit} noValidate>
      <p className="cd-booking-eyebrow">{t('حجز فوري ومجاني', 'Free instant booking')}</p>
      <h2 className="cd-booking-title">
        {t(`احجز لعبتك بـ مقهى ${cafe.name}`, `Book a game at ${cafe.name}`)}
      </h2>

      {shelfGames.length === 0 && (
        <p className="ui-note">
          {t('لسا ما في ألعاب على رف هالمقهى للحجز. ارجع شوفنا قريباً!', 'There are no games on this café\'s shelf to book yet. Check back soon!')}
        </p>
      )}

      {/* 1. اللعبة */}
      <div className="cd-field">
        <label className="cd-label">{t('1. اختار اللعبة المتوفرة', '1. Choose an available game')} *</label>
        <Dropdown options={gameOptions} value={selectedGame} onChange={setSelectedGame}
          placeholder={t('-- اختر لعبة --', '-- Choose a game --')} />
      </div>

      {/* 2 + 3 */}
      <div className="cd-field-row">
        <div className="cd-field">
          <label className="cd-label" htmlFor="cd-players">{t('2. عدد اللاعبين', '2. Players')} *</label>
          <input id="cd-players" className="cd-input" type="number" min={1} max={20}
            value={players} onChange={(e) => setPlayers(Math.max(1, Math.floor(Number(e.target.value) || 1)))} required />
        </div>
        <div className="cd-field">
          <label className="cd-label" htmlFor="cd-date">{t('3. تاريخ الحجز', '3. Booking date')} *</label>
          <DatePicker id="cd-date" value={date} onChange={setDate} min={today}
            placeholder={t('اختر تاريخ', 'Pick a date')} />
        </div>
      </div>

      {/* 4. الوقت */}
      <div className="cd-field">
        <span className="cd-label">{t('4. الوقت المتاح', '4. Available time')} *</span>
        {authLoading ? null : !user ? (
          <button type="button" className="cd-confirm-btn-ghost" onClick={() => setAuthOpen(true)}>
            {t('سجّل دخول لتشوف الأوقات وتحجز', 'Sign in to see times and book')}
          </button>
        ) : isAdmin ? (
          <p className="ui-note">{customerOnly}</p>
        ) : !selectedGame || !date ? (
          <p className="ui-note">{t('اختار اللعبة والتاريخ لتطلع الأوقات المتاحة.', 'Choose a game and a date to see the available times.')}</p>
        ) : slotsLoading ? (
          <p className="ui-note">{t('جارٍ تحميل الأوقات…', 'Loading times…')}</p>
        ) : slotsNote ? (
          <p className="ui-note">{slotsNote}</p>
        ) : slots.length === 0 ? (
          <p className="ui-note">{t('ما في أوقات فاضية بهاليوم، جرّب يوم تاني.', 'No free times on this day. Try another day.')}</p>
        ) : (
          <div className="cd-slots">
            {slots.map((s) => (
              <button key={s.start_time} type="button"
                className={`cd-slot${slot === s.start_time ? ' selected' : ''}`}
                onClick={() => setSlot(s.start_time)} aria-pressed={slot === s.start_time}>
                <span className={`cd-slot-dot${slot === s.start_time ? ' on' : ''}`} />
                <span dir="ltr">{s.end_time ? `${s.start_time} - ${s.end_time}` : s.start_time}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 5 + 6 */}
      <div className="cd-field-row">
        <div className="cd-field">
          <label className="cd-label" htmlFor="cd-name">{t('5. اسمك الكامل', '5. Full name')} *</label>
          <input id="cd-name" className="cd-input" type="text" maxLength={150}
            placeholder={t('ليث الشامي', 'Your name')}
            value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="cd-field">
          <label className="cd-label" htmlFor="cd-phone">{t('6. رقم الموبايل', '6. Mobile')} *</label>
          <input id="cd-phone" className="cd-input" type="tel" dir="ltr" maxLength={32}
            placeholder="0933 123 456"
            value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
      </div>

      <FormError message={formError} />

      <button type="submit" className="cd-submit-btn"
        disabled={submitting || !canBook || !selectedGame || !date || !slot || !name.trim() || !phone.trim()}>
        {submitting ? t('جارٍ الحجز…', 'Booking…') : t('تأكيد حجز اللعبة بالمقهى ✅', 'Confirm game booking ✅')}
      </button>
    </form>
    {/* برّا الفورم: أحداث submit بتعبر الـ portal لفوق بشجرة React */}
    {authOpen && <AuthModal defaultTab="login" onClose={closeAuth} />}
    </>
  )
}

/* ══════════════════════════════════════════
   صفحة تأكيد الحجز
══════════════════════════════════════════ */
function BookingConfirmation({ confirm, onReset }: { confirm: BookingConfirm; onReset: () => void }) {
  const { t } = usePreferences()

  return (
    <div className="cd-booking-form cd-confirm">
      {/* أيقونة + عنوان */}
      <div className="cd-confirm-top">
        <div className="cd-confirm-check">✅</div>
        <h2 className="cd-confirm-title">{t('تم تأكيد حجزك بالمقهى!', 'Your café booking is confirmed!')}</h2>
        <p className="cd-confirm-sub">
          {t(
            'فرج هالبطاقة لموظف المقهى عند الوصول وروح تلاقي لعبتك جاهزة عالطاولة.',
            'Show this card to café staff on arrival — your game will be ready at the table.',
          )}
        </p>
      </div>

      {/* بطاقة التفاصيل */}
      <div className="cd-confirm-card">
        <div className="cd-confirm-row">
          <span className="cd-confirm-label">{t('رقم الحجز:', 'Booking #:')}</span>
          <span className="cd-confirm-val cd-confirm-id">{confirm.bookingId}</span>
        </div>
        <div className="cd-confirm-row">
          <span className="cd-confirm-label">{t('المقهى:', 'Café:')}</span>
          <span className="cd-confirm-val">{confirm.cafeName}</span>
        </div>
        <div className="cd-confirm-row">
          <span className="cd-confirm-label">{t('اللعبة المحجوزة:', 'Game:')}</span>
          <span className="cd-confirm-val">{confirm.gameName}</span>
        </div>
        <div className="cd-confirm-row">
          <span className="cd-confirm-label">{t('التاريخ والوقت:', 'Date & time:')}</span>
          <span className="cd-confirm-val">{confirm.date} | {confirm.slot}</span>
        </div>
        <div className="cd-confirm-row">
          <span className="cd-confirm-label">{t('عدد اللاعبين:', 'Players:')}</span>
          <span className="cd-confirm-val">{confirm.players} {t('أشخاص', 'people')}</span>
        </div>
        <div className="cd-confirm-row">
          <span className="cd-confirm-label">{t('الاسم:', 'Name:')}</span>
          <span className="cd-confirm-val">{confirm.name}</span>
        </div>
      </div>

      {/* أزرار */}
      <div className="cd-confirm-actions">
        <Link to="/account?tab=bookings" className="cd-confirm-btn-primary">
          {t('عرض حجوزاتي بحسابي', 'View my bookings')}
        </Link>
        <button type="button" className="cd-confirm-btn-ghost" onClick={() => { onReset(); window.scrollTo({ top: 0, behavior: 'instant' }) }}>
          {t('احجز لعبة ثانية', 'Book another game')}
        </button>
      </div>
    </div>
  )
}
