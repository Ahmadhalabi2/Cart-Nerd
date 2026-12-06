import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CaretRight, FloppyDiskBack, ImageSquare as ImageIcon, TrashSimple } from '@phosphor-icons/react'
import { ErrorState, PageShell } from '../../components/ui/ui'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import { Skeleton } from '../../components/ui/Skeleton'
import { useConfirm } from '../../context/ConfirmContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { ApiError, errorMessage } from '../../lib/api'
import { categoriesApi, gamesApi, invalidate } from '../../lib/endpoints'
import { availability, formatDate, LEVEL_LABEL } from '../../lib/format'
import type { AdminGameResponse, Category, GameInput, GameLevel, GameStatus, GameTier, Media } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import AdminNav from './AdminNav'
import './AdminGames.css'

/** قيم الفورم كنصوص (حقول input)، وبتتحوّل لـ GameInput وقت الحفظ */
interface FormState {
  name: string
  description: string
  category_id: string
  purchase_price: string
  rental_price_per_day: string
  stock_quantity: string // فاضي = بدون تغيير (السيرفر ما بيرجّع المخزون الكلي)
  status: GameStatus
  min_age: string
  level_game: GameLevel
  min_players: string
  max_players: string
  play_duration_minutes: string
  subscription_tier: GameTier | '' // فاضي = بدون تغيير (ما بيرجع بالـ API)
}

const EMPTY: FormState = {
  name: '',
  description: '',
  category_id: '',
  purchase_price: '',
  rental_price_per_day: '',
  stock_quantity: '',
  status: 'ACTIVE',
  min_age: '6',
  level_game: 'EASY',
  min_players: '2',
  max_players: '4',
  play_duration_minutes: '30',
  subscription_tier: '',
}

const PRICE_RE = /^\d{1,10}(\.\d{1,2})?$/ // نفس قاعدة السيرفر

function fromGame(g: AdminGameResponse): FormState {
  return {
    name: g.name,
    description: g.description,
    category_id: String(g.category_id),
    purchase_price: g.purchase_price,
    rental_price_per_day: g.rental_price_per_day,
    stock_quantity: String(g.stock_quantity),
    status: g.status,
    min_age: String(g.min_age),
    level_game: g.level_game,
    min_players: String(g.min_players),
    max_players: String(g.max_players),
    play_duration_minutes: String(g.play_duration_minutes),
    subscription_tier: g.subscription_tier ?? '',
  }
}

/** الحقول اللي منقدر نتأكد إنها انحفظت (السيرفر بيرجّعها) */
const COMPARABLE = [
  'name', 'description', 'category_id', 'purchase_price', 'rental_price_per_day', 'status',
  'min_age', 'level_game', 'min_players', 'max_players', 'play_duration_minutes',
  'stock_quantity', 'subscription_tier',
] as const

const samePrice = (a: string, b: string) => Number(a) === Number(b)

export default function AdminGameEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { notify } = useToast()
  const confirm = useConfirm()

  const game = useAsync((signal) => (isNew ? Promise.resolve(null) : gamesApi.get(id!, signal)), [id, isNew])
  const cats = useAsync(() => categoriesApi.list(), [])
  usePageMeta(isNew ? t('لعبة جديدة', 'New game') : t(`تعديل: ${game.data?.name ?? ''}`, `Edit: ${game.data?.name ?? ''}`), undefined, { noindex: true })

  const [form, setForm] = useState<FormState>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [saving, setSaving] = useState(false)
  /* صور اللعبة الجديدة + فهرس الأساسية، أو صور إضافية للعبة الموجودة */
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [primaryIndex, setPrimaryIndex] = useState(0)
  const [extraFiles, setExtraFiles] = useState<File[]>([])
  /* أي صورة جديدة بتصير الأساسية (null = خلّي الحالية). بدون هاد الصور الجديدة ما بتصير أساسية أبداً،
     وقائمة الألعاب بتعرض الأساسية بس، فاللعبة بتطلع بلا صورة بالقائمة */
  const [extraPrimary, setExtraPrimary] = useState<number | null>(null)
  const [mediaBusy, setMediaBusy] = useState(false)
  const hasPrimary = !!game.data?.media.some((m: Media) => m.is_primary)
  /* إذا ما في أساسية (مثلاً انمسحت)، أول صورة جديدة بتصير الأساسية */
  const extraMain = extraPrimary ?? (hasPrimary ? null : 0)

  useEffect(() => {
    if (game.data) setForm(fromGame(game.data as AdminGameResponse))
  }, [game.data])

  const original = useMemo(() => (game.data ? fromGame(game.data as AdminGameResponse) : EMPTY), [game.data])
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const labels: Record<keyof FormState, string> = {
    name: t('اسم اللعبة', 'Game name'),
    description: t('الوصف', 'Description'),
    category_id: t('التصنيف', 'Category'),
    purchase_price: t('سعر الشراء', 'Purchase price'),
    rental_price_per_day: t('سعر الإيجار باليوم', 'Rental price per day'),
    stock_quantity: t('الكمية الكلية بالمخزون', 'Total stock'),
    status: t('الحالة', 'Status'),
    min_age: t('أقل عمر', 'Minimum age'),
    level_game: t('الصعوبة', 'Difficulty'),
    min_players: t('أقل عدد لاعبين', 'Min players'),
    max_players: t('أكتر عدد لاعبين', 'Max players'),
    play_duration_minutes: t('مدة اللعب (دقيقة)', 'Play time (minutes)'),
    subscription_tier: t('فئة الاشتراك', 'Subscription tier'),
  }

  function validate(f: FormState) {
    const e: Partial<Record<keyof FormState, string>> = {}
    const int = (v: string, min: number) => /^\d+$/.test(v) && Number(v) >= min
    if (!f.name.trim()) e.name = t('الاسم مطلوب', 'Name is required')
    else if (f.name.trim().length > 200) e.name = t('أطول من 200 حرف', 'Longer than 200 characters')
    if (!f.description.trim()) e.description = t('الوصف مطلوب', 'Description is required')
    if (!f.category_id) e.category_id = t('اختار تصنيف', 'Pick a category')
    if (!PRICE_RE.test(f.purchase_price)) e.purchase_price = t('رقم متل 35 أو 19.99', 'A number like 35 or 19.99')
    if (!PRICE_RE.test(f.rental_price_per_day)) e.rental_price_per_day = t('رقم متل 4 أو 2.50', 'A number like 4 or 2.50')
    if (isNew ? !int(f.stock_quantity, 0) : f.stock_quantity !== '' && !int(f.stock_quantity, 0))
      e.stock_quantity = t('رقم صحيح 0 أو أكتر', 'A whole number, 0 or more')
    if (!int(f.min_age, 1)) e.min_age = t('رقم صحيح من 1', 'A whole number from 1')
    if (!int(f.min_players, 1)) e.min_players = t('رقم صحيح من 1', 'A whole number from 1')
    if (!int(f.max_players, 1)) e.max_players = t('رقم صحيح من 1', 'A whole number from 1')
    else if (int(f.min_players, 1) && Number(f.max_players) < Number(f.min_players))
      e.max_players = t('لازم يكون أكبر أو يساوي الأقل', 'Must be ≥ the minimum')
    if (!int(f.play_duration_minutes, 1)) e.play_duration_minutes = t('رقم صحيح من 1', 'A whole number from 1')
    if (isNew && !f.subscription_tier) e.subscription_tier = t('اختار فئة', 'Pick a tier')
    return e
  }

  function toInput(f: FormState): GameInput {
    return {
      name: f.name.trim(),
      description: f.description.trim(),
      category_id: Number(f.category_id),
      purchase_price: f.purchase_price,
      rental_price_per_day: f.rental_price_per_day,
      stock_quantity: Number(f.stock_quantity || 0),
      status: f.status,
      min_age: Number(f.min_age),
      level_game: f.level_game,
      min_players: Number(f.min_players),
      max_players: Number(f.max_players),
      play_duration_minutes: Number(f.play_duration_minutes),
      subscription_tier: (f.subscription_tier || 'A') as GameTier,
    }
  }

  /** بس الحقول اللي تغيّرت (PATCH) */
  function diff(f: FormState): Partial<GameInput> {
    const full = toInput(f)
    const out: Partial<GameInput> = {}
    for (const k of COMPARABLE) {
      const changed = k.includes('price') ? !samePrice(f[k], original[k]) : f[k] !== original[k]
      if (changed) (out as Record<string, unknown>)[k] = full[k]
    }
    if (f.stock_quantity !== '') out.stock_quantity = full.stock_quantity
    if (f.subscription_tier) out.subscription_tier = f.subscription_tier
    return out
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate(form)
    setErrors(errs)
    if (isNew && newFiles.length === 0) {
      notify(t('لازم تختار صورة وحدة على الأقل (الأولى أو المحدد هي الأساسية)', 'Pick at least one image (the selected one becomes primary)'), 'error')
      return
    }
    if (Object.keys(errs).length) {
      notify(t('في حقول بدها تصحيح', 'Some fields need fixing'), 'error')
      return
    }
    setSaving(true)
    try {
      if (isNew) {
        const created = await gamesApi.create(toInput(form), newFiles, primaryIndex)
        invalidate('games')
        notify(t('انضافت اللعبة', 'Game added'))
        navigate(`/admin/games/${created.id}`, { replace: true })
        return
      }

      const patch = diff(form)
      if (Object.keys(patch).length) {
        await gamesApi.update(Number(id), patch)
        invalidate('games')
      } else if (extraFiles.length === 0) {
        notify(t('ما في تغييرات لتنحفظ', 'Nothing changed'), 'info')
        return
      }
      if (extraFiles.length) {
        await gamesApi.addMedia(Number(id), extraFiles, extraMain ?? undefined)
        invalidate('games')
        setExtraFiles([])
        setExtraPrimary(null)
      }
      game.reload()
      notify(t('انحفظت التعديلات', 'Changes saved'))
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete() {
    if (!game.data) return
    const ok = await confirm({
      title: t(`حذف «${game.data.name}»؟`, `Delete “${game.data.name}”?`),
      message: t(
        'رح تختفي اللعبة من الموقع وما حدا بيقدر يشوفها أو يطلبها. الطلبات القديمة بتضل محفوظة، وبتقدر ترجّعها لاحقاً.',
        'The game will disappear from the site and nobody will be able to see or order it. Past orders stay intact, and you can restore it later.',
      ),
      confirmLabel: t('حذف', 'Delete'),
      tone: 'danger',
    })
    if (!ok) return
    setSaving(true)
    try {
      await gamesApi.remove(Number(id))
      invalidate('games')
      notify(t('انحذفت اللعبة', 'Game deleted'), 'removed')
      navigate('/admin/games', { replace: true })
    } catch (err) {
      // السيرفر بيمنع الحذف طالما في طلبات أو إيجارات لسا ما خلصت على اللعبة
      const blocked = err instanceof ApiError && (err.status === 400 || err.status === 409)
      notify(
        blocked
          ? t(
              'ما فيك تحذف هاللعبة هلأ لأنو عليها طلبات أو إيجارات لسا ما خلصت. خلّصها أولاً، أو غيّر حالة اللعبة لغير نشطة بدل الحذف.',
              "You can't delete this game right now because it still has unfinished orders or rentals. Finish them first, or set the game to inactive instead.",
            )
          : errorMessage(err),
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  /** حذف صورة من ميديا اللعبة الموجودة */
  async function onRemoveMedia(m: Media) {
    if (!game.data) return
    const ok = await confirm({
      title: t('حذف هالصورة؟', 'Delete this image?'),
      message: m.is_primary
        ? t('هي الصورة الأساسية — رح تتبدل بأول صورة تانية متوفرة.', 'This is the primary image — it will be replaced by the next available one.')
        : undefined,
      confirmLabel: t('حذف', 'Delete'),
      tone: 'danger',
    })
    if (!ok) return
    setMediaBusy(true)
    try {
      await gamesApi.removeMedia(Number(id), m.id)
      game.reload()
      invalidate('games')
      notify(t('انحذفت الصورة', 'Image deleted'), 'removed')
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setMediaBusy(false)
    }
  }

  const title = isNew ? t('لعبة جديدة', 'New game') : game.data?.name ?? t('تعديل لعبة', 'Edit game')
  const avail = game.data ? availability(game.data) : null

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={title}
      actions={
        <Link className="ui-btn ui-btn--ghost" to="/admin/games">
          <CaretRight size={15} className="dir-flip" aria-hidden="true" /> {t('كل الألعاب', 'All games')}
        </Link>
      }
    >
      <AdminNav />

      {!isNew && game.error ? (
        <ErrorState error={game.error} onRetry={game.reload} />
      ) : !isNew && !game.data ? (
        <div className="agm-layout">
          <Skeleton height={520} radius={20} />
          <Skeleton height={320} radius={20} />
        </div>
      ) : (
        <form className="agm-layout" onSubmit={onSubmit} noValidate>
          <div className="agm-main">
            <Section title={t('المعلومات الأساسية', 'Basic info')}>
              <Field label={labels.name} error={errors.name}>
                <input className="ui-input" value={form.name} maxLength={200} onChange={(e) => set('name', e.target.value)} />
              </Field>
              <Field label={labels.description} error={errors.description}>
                <textarea className="ui-input" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
              </Field>
              <Field label={labels.category_id} error={errors.category_id} group>
                <CustomSelect
                  ariaLabel={labels.category_id}
                  placeholder={t('اختار…', 'Choose…')}
                  value={String(form.category_id)}
                  onChange={(v) => set('category_id', v)}
                  options={cats.data?.map((c: Category) => ({ value: String(c.id), label: c.name })) ?? []}
                />
              </Field>
            </Section>

            <Section title={t('الأسعار', 'Prices')} hint={t('بالليرة السورية، لحد خانتين عشريتين.', 'In SYP, up to 2 decimals.')}>
              <div className="agm-row">
                <Field label={labels.rental_price_per_day} error={errors.rental_price_per_day}>
                  <input className="ui-input" inputMode="decimal" dir="ltr" value={form.rental_price_per_day} onChange={(e) => set('rental_price_per_day', e.target.value.trim())} />
                </Field>
                <Field label={labels.purchase_price} error={errors.purchase_price}>
                  <input className="ui-input" inputMode="decimal" dir="ltr" value={form.purchase_price} onChange={(e) => set('purchase_price', e.target.value.trim())} />
                </Field>
              </div>
            </Section>

            <Section title={t('اللعب', 'Gameplay')}>
              <div className="agm-row agm-row--3">
                <Field label={labels.min_players} error={errors.min_players}>
                  <input className="ui-input" type="number" min={1} dir="ltr" value={form.min_players} onChange={(e) => set('min_players', e.target.value)} />
                </Field>
                <Field label={labels.max_players} error={errors.max_players}>
                  <input className="ui-input" type="number" min={1} dir="ltr" value={form.max_players} onChange={(e) => set('max_players', e.target.value)} />
                </Field>
                <Field label={labels.play_duration_minutes} error={errors.play_duration_minutes}>
                  <input className="ui-input" type="number" min={1} dir="ltr" value={form.play_duration_minutes} onChange={(e) => set('play_duration_minutes', e.target.value)} />
                </Field>
              </div>
              <div className="agm-row">
                <Field label={labels.min_age} error={errors.min_age}>
                  <input className="ui-input" type="number" min={1} dir="ltr" value={form.min_age} onChange={(e) => set('min_age', e.target.value)} />
                </Field>
                <Field label={labels.level_game} group>
                  <div className="agm-seg" role="radiogroup" aria-label={labels.level_game}>
                    {(['EASY', 'MEDIUM', 'HARD'] as GameLevel[]).map((l) => (
                      <button key={l} type="button" role="radio" aria-checked={form.level_game === l} className={form.level_game === l ? 'is-active' : ''} onClick={() => set('level_game', l)}>
                        {LEVEL_LABEL[l]}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
            </Section>

            <Section title={t('المخزون والحالة', 'Stock & status')}>
              <div className="agm-row">
                <Field
                  label={labels.stock_quantity}
                  error={errors.stock_quantity}
                  hint={isNew ? undefined : t('اتركه فاضي إذا ما بدك تغيّره', 'Leave empty to keep it unchanged')}
                >
                  <input className="ui-input" type="number" min={0} dir="ltr" value={form.stock_quantity} placeholder={isNew ? '0' : t('بدون تغيير', 'Unchanged')} onChange={(e) => set('stock_quantity', e.target.value)} />
                </Field>
                <Field
                  group
                  label={labels.subscription_tier}
                  error={errors.subscription_tier}
                  hint={isNew ? undefined : t('القيمة الحالية ما بترجع من السيرفر', 'The current value is not returned by the server')}
                >
                  <CustomSelect
                    ariaLabel={labels.subscription_tier}
                    placeholder={isNew ? t('اختار…', 'Choose…') : t('بدون تغيير', 'Unchanged')}
                    value={form.subscription_tier}
                    onChange={(v) => set('subscription_tier', v as GameTier | '')}
                    options={[
                      ...(isNew ? [] : [{ value: '', label: t('بدون تغيير', 'Unchanged') }]),
                      { value: 'A', label: 'A' },
                      { value: 'B', label: 'B' },
                      { value: 'C', label: 'C' },
                    ]}
                  />
                </Field>
              </div>
              <Field label={labels.status} group>
                <div className="agm-seg" role="radiogroup" aria-label={labels.status}>
                  {(
                    [
                      ['ACTIVE', t('فعّالة: بتبين بالموقع', 'Active: shown on the site')],
                      ['INACTIVE', t('موقوفة: مخفية عن الطلب', 'Inactive: hidden from ordering')],
                    ] as [GameStatus, string][]
                  ).map(([s, label]) => (
                    <button key={s} type="button" role="radio" aria-checked={form.status === s} className={form.status === s ? 'is-active' : ''} onClick={() => set('status', s)}>
                      {label}
                    </button>
                  ))}
                </div>
              </Field>
            </Section>
          </div>

          <aside className="agm-side">
            <Section title={t('الصور', 'Images')}>
              {isNew ? (
                <>
                  <Field label={t('صور اللعبة (على الأقل وحدة)', 'Game images (at least one)')}>
                    <input
                      className="ui-input"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        setNewFiles(Array.from(e.target.files ?? []))
                        setPrimaryIndex(0)
                      }}
                    />
                  </Field>
                  {newFiles.length > 0 && (
                    <>
                      <div className="agm-media">
                        {newFiles.map((f, i) => (
                          <figure key={f.name + i} className={i === primaryIndex ? 'is-primary' : ''}>
                            <img src={URL.createObjectURL(f)} alt={f.name} />
                            {i === primaryIndex && <figcaption>{t('الأساسية', 'Primary')}</figcaption>}
                          </figure>
                        ))}
                      </div>
                      <Field label={t('الصورة الأساسية', 'Primary image')} group>
                        <div className="agm-seg" role="radiogroup" aria-label={t('الصورة الأساسية', 'Primary image')}>
                          {newFiles.map((f, i) => (
                            <button
                              key={f.name + i}
                              type="button"
                              role="radio"
                              aria-checked={primaryIndex === i}
                              className={primaryIndex === i ? 'is-active' : ''}
                              onClick={() => setPrimaryIndex(i)}
                            >
                              {i + 1}
                            </button>
                          ))}
                        </div>
                      </Field>
                    </>
                  )}
                </>
              ) : (
                <>
                  {game.data?.media.length ? (
                    <div className="agm-media">
                      {game.data.media.map((m: Media) => (
                        <figure key={m.id} className={m.is_primary && extraMain === null ? 'is-primary' : ''}>
                          <img src={m.url} alt="" loading="lazy" />
                          {m.is_primary && (
                            <figcaption>
                              {extraMain === null ? t('الأساسية', 'Primary') : t('الحالية', 'Current')}
                            </figcaption>
                          )}
                          <button
                            type="button"
                            className="agm-media-del"
                            onClick={() => void onRemoveMedia(m)}
                            disabled={mediaBusy}
                            aria-label={t('حذف الصورة', 'Delete image')}
                          >
                            <TrashSimple size={14} aria-hidden="true" />
                          </button>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <p className="agm-muted">
                      <ImageIcon size={16} aria-hidden="true" /> {t('ما في صور', 'No images')}
                    </p>
                  )}
                  <Field label={t('إضافة صور (بتنحفظ مع حفظ التعديلات)', 'Add images (saved on submit)')}>
                    <input
                      className="ui-input"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        setExtraFiles(Array.from(e.target.files ?? []))
                        setExtraPrimary(null)
                      }}
                    />
                  </Field>
                  {extraFiles.length > 0 && (
                    <>
                      <div className="agm-media">
                        {extraFiles.map((f, i) => (
                          <figure key={f.name + i} className={i === extraMain ? 'is-primary' : ''}>
                            <img src={URL.createObjectURL(f)} alt={f.name} />
                            <figcaption>
                              {i !== extraMain
                                ? t('جديدة', 'New')
                                : hasPrimary
                                  ? t('الأساسية الجديدة', 'New primary')
                                  : t('الأساسية', 'Primary')}
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                      <Field label={t('الصورة الأساسية', 'Primary image')} group>
                        <div className="agm-seg" role="radiogroup" aria-label={t('الصورة الأساسية', 'Primary image')}>
                          {hasPrimary && (
                            <button
                              type="button"
                              role="radio"
                              aria-checked={extraMain === null}
                              className={extraMain === null ? 'is-active' : ''}
                              onClick={() => setExtraPrimary(null)}
                            >
                              {t('الحالية', 'Current')}
                            </button>
                          )}
                          {extraFiles.map((f, i) => (
                            <button
                              key={f.name + i}
                              type="button"
                              role="radio"
                              aria-checked={extraMain === i}
                              className={extraMain === i ? 'is-active' : ''}
                              onClick={() => setExtraPrimary(i)}
                            >
                              {t(`الجديدة ${i + 1}`, `New ${i + 1}`)}
                            </button>
                          ))}
                        </div>
                      </Field>
                    </>
                  )}
                </>
              )}
            </Section>

            {avail && game.data && (
              <Section title={t('الوضع الحالي', 'Current state')}>
                <dl className="ui-dl">
                  <dt>{t('المتاح هلأ', 'Available now')}</dt>
                  <dd>{game.data.available_quantity}</dd>
                  <dt>{t('للزبائن', 'For customers')}</dt>
                  <dd>{avail.label}</dd>
                  <dt>{t('آخر تعديل', 'Last updated')}</dt>
                  <dd>{formatDate(game.data.updated_at)}</dd>
                </dl>
                <Link className="agm-view" to={`/games/${game.data.id}`} target="_blank" rel="noopener">
                  {t('شوف صفحة اللعبة بالموقع ↗', 'View the game page ↗')}
                </Link>
              </Section>
            )}

            <div className="agm-actions">
              <button type="submit" className="ui-btn ui-btn--block" disabled={saving}>
                <FloppyDiskBack size={16} aria-hidden="true" /> {isNew ? t('إضافة اللعبة', 'Add game') : t('حفظ التعديلات', 'Save changes')}
              </button>
              {!isNew && (
                <button type="button" className="ui-btn ui-btn--danger ui-btn--block" onClick={onDelete} disabled={saving}>
                  <TrashSimple size={16} aria-hidden="true" /> {t('حذف اللعبة', 'Delete game')}
                </button>
              )}
            </div>
          </aside>
        </form>
      )}
    </PageShell>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="ui-card agm-section">
      <header>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </header>
      {children}
    </section>
  )
}

/** group = مجموعة أزرار (مش input واحد): منستعمل div، لأنو <label> بيكبس أول زر لما تكبس عالنص */
function Field({ label, error, hint, group = false, children }: { label: string; error?: string; hint?: string; group?: boolean; children: ReactNode }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className={`agm-field ${error ? 'has-error' : ''}`}>
      <span className="agm-label">{label}</span>
      {children}
      {error ? <span className="agm-error">{error}</span> : hint ? <span className="agm-fhint">{hint}</span> : null}
    </Tag>
  )
}