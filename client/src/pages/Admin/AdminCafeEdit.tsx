import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CaretRight, Storefront, FloppyDiskBack, ImageSquare as ImageIcon, X } from '@phosphor-icons/react'
import { ErrorState, PageShell, StatusBadge } from '../../components/ui/ui'
import { Skeleton } from '../../components/ui/Skeleton'
import { useConfirm } from '../../context/ConfirmContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { errorMessage } from '../../lib/api'
import { adminCafesApi } from '../../lib/endpoints'
import { loadCatalog } from '../Games/Games'
import type { CafeAdminResponse, CafeInput, Media } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { usePageMeta } from '../../lib/usePageMeta'
import { gameImage } from '../../lib/format'
import AdminNav from './AdminNav'
import './AdminCafes.css'
import './AdminGames.css' // كلاسات agm-* (النموذج والصور) معرّفة هناك

/* ─────────────────── types ─────────────────── */
interface FormState {
  name: string
  description: string
  opens_at: string
  closes_at: string
  address: string
  phone: string
  status: 'ACTIVE' | 'INACTIVE'
}

const EMPTY: FormState = {
  name: '',
  description: '',
  opens_at: '09:00',
  closes_at: '23:00',
  address: '',
  phone: '',
  status: 'ACTIVE',
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

function fromCafe(c: CafeAdminResponse): FormState {
  return {
    name: c.name,
    description: c.description,
    opens_at: c.opens_at.slice(0, 5),
    closes_at: c.closes_at.slice(0, 5),
    address: c.address,
    phone: c.phone,
    status: c.status,
  }
}

/* ─────────────────── sub-components ─────────────────── */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="agm-section ui-card">
      <header>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </header>
      {children}
    </div>
  )
}

function Field({
  label, error, hint, children,
}: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className={`agm-field ${error ? 'has-error' : ''}`}>
      <label className="agm-label">{label}</label>
      {children}
      {error && <span className="agm-error">{error}</span>}
      {hint && !error && <span className="agm-fhint">{hint}</span>}
    </div>
  )
}

/* ─────────────────── main component ─────────────────── */
export default function AdminCafeEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { notify } = useToast()
  const confirm = useConfirm()

  /* جلب البيانات */
  const cafeAsync = useAsync(
    (signal) => (isNew ? Promise.resolve(null) : adminCafesApi.get(id!, signal)),
    [id, isNew],
  )
  // Load all games (not just first 10)
  const gamesAsync = useAsync(() => loadCatalog().then(catalog => catalog.games), [])

  usePageMeta(
    isNew ? t('مقهى جديد', 'New café') : t(`تعديل: ${cafeAsync.data?.name ?? ''}`, `Edit: ${cafeAsync.data?.name ?? ''}`),
    undefined,
    { noindex: true },
  )

  /* فورم */
  const [form, setForm] = useState<FormState>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [saving, setSaving] = useState(false)

  /* صور */
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [primaryIndex, setPrimaryIndex] = useState(0)
  const [mediaBusy, setMediaBusy] = useState(false)

  /* ألعاب المقهى */
  const [linkedIds, setLinkedIds] = useState<number[]>([])
  const [gamesBusy, setGamesBusy] = useState(false)
  const [gameSearch, setGameSearch] = useState('')

  useEffect(() => {
    if (cafeAsync.data) {
      setForm(fromCafe(cafeAsync.data))
    }
  }, [cafeAsync.data])

  /* ربط الألعاب المحفوظة بالمقهى — نجلبها من detail عبر /cafes/:id */
  const cafeDetailAsync = useAsync(
    async (signal) => {
      if (isNew || !id) return null
      const { cafesApi } = await import('../../lib/endpoints')
      return cafesApi.get(id, signal)
    },
    [id, isNew],
  )
  useEffect(() => {
    if (cafeDetailAsync.data) {
      setLinkedIds(cafeDetailAsync.data.games.map((g) => g.id))
    }
  }, [cafeDetailAsync.data])

  const original = useMemo(
    () => (cafeAsync.data ? fromCafe(cafeAsync.data) : EMPTY),
    [cafeAsync.data],
  )

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  /* ─── validation ─── */
  function validate(f: FormState) {
    const e: Partial<Record<keyof FormState, string>> = {}
    if (!f.name.trim()) e.name = t('الاسم مطلوب', 'Name is required')
    else if (f.name.trim().length > 150) e.name = t('أطول من 150 حرف', 'More than 150 characters')
    if (!f.description.trim()) e.description = t('الوصف مطلوب', 'Description is required')
    if (!TIME_RE.test(f.opens_at)) e.opens_at = t('الصيغة HH:MM (مثال 09:00)', 'Format HH:MM (e.g. 09:00)')
    if (!TIME_RE.test(f.closes_at)) e.closes_at = t('الصيغة HH:MM (مثال 23:00)', 'Format HH:MM (e.g. 23:00)')
    if (!f.address.trim()) e.address = t('العنوان مطلوب', 'Address is required')
    if (!f.phone.trim()) e.phone = t('الهاتف مطلوب', 'Phone is required')
    else if (!/^\+?[\d\s\-().]{7,32}$/.test(f.phone.trim())) e.phone = t('رقم هاتف غير صالح', 'Invalid phone number')
    return e
  }

  /* ─── حفظ البيانات الأساسية ─── */
  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate(form)
    if (Object.keys(errs).length) { setErrors(errs); return }

    setSaving(true)
    try {
      if (isNew) {
        const created = (await adminCafesApi.create(
          { ...form },
          newFiles,
          newFiles.length ? primaryIndex : undefined,
        )) as { id: number }
        notify(t('تم إنشاء المقهى', 'Café created'), 'success')
        navigate(`/admin/cafes/${created.id}`, { replace: true })
      } else {
        // أرسل فقط الحقول المتغيرة
        const diff: Partial<CafeInput> = {}
        for (const k of Object.keys(form) as (keyof FormState)[]) {
          if (form[k] !== original[k]) (diff as Record<string, string>)[k] = form[k]
        }
        if (Object.keys(diff).length) {
          await adminCafesApi.update(Number(id), diff)
        }
        notify(t('تم الحفظ', 'Saved'), 'success')
        cafeAsync.reload()
      }
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  /* ─── رفع صور إضافية ─── */
  async function handleAddMedia() {
    if (!newFiles.length || isNew) return
    setMediaBusy(true)
    try {
      await adminCafesApi.addMedia(Number(id), newFiles, primaryIndex)
      notify(t('تم رفع الصور', 'Images uploaded'), 'success')
      setNewFiles([])
      setPrimaryIndex(0)
      cafeAsync.reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setMediaBusy(false)
    }
  }

  /* ─── حذف صورة ─── */
  async function handleRemoveMedia(media: Media) {
    const ok = await confirm({
      title: t('حذف الصورة؟', 'Delete image?'),
      message: t('ما في تراجع.', "This can't be undone."),
      confirmLabel: t('احذف', 'Delete'),
      tone: 'danger' as const,
    })
    if (!ok) return
    setMediaBusy(true)
    try {
      await adminCafesApi.removeMedia(Number(id), media.id)
      notify(t('تم حذف الصورة', 'Image deleted'), 'success')
      cafeAsync.reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setMediaBusy(false)
    }
  }

  /* ─── تعيين الألعاب ─── */
  async function handleSaveGames() {
    if (isNew) return
    setGamesBusy(true)
    try {
      await adminCafesApi.setGames(Number(id), linkedIds)
      notify(t('تم حفظ الألعاب', 'Games saved'), 'success')
      cafeDetailAsync.reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setGamesBusy(false)
    }
  }

  function toggleGame(gid: number) {
    setLinkedIds((prev) =>
      prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid],
    )
  }

  /* ─── الألعاب المفلترة للبحث ─── */
  const filteredGames = useMemo(() => {
    const allGames = gamesAsync.data ?? []
    const q = gameSearch.trim().toLowerCase()
    if (!q) return allGames
    return allGames.filter((g) => g.name.toLowerCase().includes(q))
  }, [gamesAsync.data, gameSearch])

  /* ─── loading / error ─── */
  if (!isNew && ((cafeAsync.loading && !cafeAsync.data) || cafeAsync.error)) {
    return (
      <PageShell className="adm-page" eyebrow={t('الإدارة', 'Admin')} title={t('تعديل المقهى', 'Edit café')}>
        <AdminNav />
        {cafeAsync.error ? (
          <ErrorState error={cafeAsync.error} onRetry={cafeAsync.reload} />
        ) : (
          <div className="agm-layout">
            <Skeleton height={420} radius={20} />
            <Skeleton height={320} radius={20} />
          </div>
        )}
      </PageShell>
    )
  }

  const existingMedia = cafeAsync.data?.media ?? []

  return (
    <PageShell
      className="adm-page"
      eyebrow={t('الإدارة', 'Admin')}
      title={isNew ? t('مقهى جديد', 'New café') : (cafeAsync.data?.name ?? t('تعديل المقهى', 'Edit café'))}
      actions={
        <Link className="ui-btn ui-btn--ghost" to="/admin/cafes">
          <CaretRight size={15} className="dir-flip" aria-hidden="true" /> {t('كل المقاهي', 'All cafés')}
        </Link>
      }
    >
      <AdminNav />

      <form onSubmit={handleSubmit} noValidate>
        <div className="agm-layout">
          {/* ── العمود الرئيسي ── */}
          <div className="agm-main">

            {/* المعلومات الأساسية */}
            <Section
              title={t('المعلومات الأساسية', 'Basic information')}
              hint={t('الاسم والوصف يظهران للزبائن في صفحة المقاهي.', 'Name and description appear to customers on the cafés page.')}
            >
              <Field label={t('اسم المقهى', 'Café name')} error={errors.name}>
                <input
                  className="ui-input"
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder={t('مثال: مقهى الزاوية', 'e.g. Corner Café')}
                  maxLength={150}
                />
              </Field>
              <Field label={t('الوصف', 'Description')} error={errors.description}>
                <textarea
                  className="ui-input"
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  rows={4}
                  placeholder={t('وصف مختصر يعطي الزبون فكرة عن المقهى…', 'A short description that gives customers an idea of the café…')}
                />
              </Field>
            </Section>

            {/* التفاصيل */}
            <Section
              title={t('التفاصيل', 'Details')}
              hint={t('أوقات العمل والموقع ورقم الهاتف.', 'Opening hours, location, and phone number.')}
            >
              <div className="agm-row">
                <Field
                  label={t('وقت الفتح', 'Opens at')}
                  error={errors.opens_at}
                  hint="HH:MM"
                >
                  <input
                    className="ui-input"
                    value={form.opens_at}
                    onChange={(e) => set('opens_at', e.target.value)}
                    placeholder="09:00"
                    dir="ltr"
                  />
                </Field>
                <Field
                  label={t('وقت الإغلاق', 'Closes at')}
                  error={errors.closes_at}
                  hint="HH:MM"
                >
                  <input
                    className="ui-input"
                    value={form.closes_at}
                    onChange={(e) => set('closes_at', e.target.value)}
                    placeholder="23:00"
                    dir="ltr"
                  />
                </Field>
              </div>
              <Field label={t('العنوان', 'Address')} error={errors.address}>
                <input
                  className="ui-input"
                  value={form.address}
                  onChange={(e) => set('address', e.target.value)}
                  placeholder={t('الشارع، الحي، المدينة', 'Street, district, city')}
                />
              </Field>
              <Field label={t('رقم الهاتف', 'Phone number')} error={errors.phone}>
                <input
                  className="ui-input"
                  value={form.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  placeholder="+962791234567"
                  dir="ltr"
                  inputMode="tel"
                />
              </Field>
            </Section>

            {/* الحالة */}
            <Section title={t('الحالة', 'Status')}>
              <div className="agm-seg" role="group" aria-label={t('الحالة', 'Status')}>
                {(['ACTIVE', 'INACTIVE'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={form.status === s ? 'is-active' : ''}
                    onClick={() => set('status', s)}
                  >
                    {s === 'ACTIVE' ? t('فعّال', 'Active') : t('موقوف', 'Inactive')}
                  </button>
                ))}
              </div>
            </Section>

            {/* ألعاب المقهى — للتعديل فقط */}
            {!isNew && (
              <Section
                title={t('ألعاب المقهى', "Café's games")}
                hint={t('اختر الألعاب المتوفرة في هذا المقهى.', 'Select the games available at this café.')}
              >
                <input
                  className="ui-input acf-game-search"
                  value={gameSearch}
                  onChange={(e) => setGameSearch(e.target.value)}
                  placeholder={t('ابحث باسم اللعبة…', 'Search by game name…')}
                />

                {gamesAsync.loading && !gamesAsync.data ? (
                  <div className="acf-games-grid">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} height={56} />
                    ))}
                  </div>
                ) : (
                  <div className="acf-games-grid">
                    {filteredGames.map((g) => {
                      const on = linkedIds.includes(g.id)
                      return (
                        <label key={g.id} className={`acf-game-row ${on ? 'is-linked' : ''}`}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleGame(g.id)}
                            className="sr-only"
                          />
                          <img src={gameImage(g.primary_image_url)} alt="" loading="lazy" />
                          <span>{g.name}</span>
                          {on && <StatusBadge tone="success">{t('مربوط', 'Linked')}</StatusBadge>}
                        </label>
                      )
                    })}
                  </div>
                )}

                <div className="acf-games-footer">
                  <span className="agm-fhint">
                    {t(`${linkedIds.length} لعبة مختارة`, `${linkedIds.length} game(s) selected`)}
                  </span>
                  <button
                    type="button"
                    className="ui-btn ui-btn--sm"
                    disabled={gamesBusy}
                    onClick={handleSaveGames}
                  >
                    {gamesBusy ? t('جار الحفظ…', 'Saving…') : t('حفظ الألعاب', 'Save games')}
                  </button>
                </div>
              </Section>
            )}
          </div>

          {/* ── العمود الجانبي ── */}
          <aside className="agm-side">

            {/* أزرار الحفظ */}
            <div className="ui-card agm-actions">
              <button type="submit" className="ui-btn" disabled={saving}>
                <FloppyDiskBack size={16} aria-hidden="true" />
                {saving ? t('جار الحفظ…', 'Saving…') : isNew ? t('إنشاء المقهى', 'Create café') : t('حفظ التعديلات', 'Save changes')}
              </button>
              {!isNew && cafeAsync.data && (
                <Link
                  className="ui-btn ui-btn--ghost"
                  to={`/cafes/${id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Storefront size={15} aria-hidden="true" /> {t('عرض الصفحة', 'View page')}
                </Link>
              )}
            </div>

            {/* الصور */}
            <div className="ui-card">
              <h3 className="acf-side-title">
                <ImageIcon size={16} aria-hidden="true" /> {t('صور المقهى', 'Café images')}
              </h3>

              {/* الصور الموجودة */}
              {existingMedia.filter((m) => m.media_type === 'IMAGE').length > 0 && (
                <div className="agm-media agm-media--spaced">
                  {existingMedia
                    .filter((m) => m.media_type === 'IMAGE')
                    .map((m) => (
                      <figure key={m.id} className={m.is_primary ? 'is-primary' : ''}>
                        <img src={m.url} alt="" loading="lazy" />
                        {m.is_primary && (
                          <figcaption>{t('رئيسية', 'Primary')}</figcaption>
                        )}
                        <button
                          type="button"
                          className="agm-media-del"
                          disabled={mediaBusy}
                          aria-label={t('احذف الصورة', 'Delete image')}
                          onClick={() => handleRemoveMedia(m)}
                        >
                          <X size={12} aria-hidden="true" />
                        </button>
                      </figure>
                    ))}
                </div>
              )}

              {/* رفع صور جديدة */}
              <label className="acf-upload-btn">
                <ImageIcon size={15} aria-hidden="true" />
                {t('اختر صور', 'Choose images')}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    setNewFiles(files)
                    setPrimaryIndex(0)
                    e.target.value = ''
                  }}
                />
              </label>

              {newFiles.length > 0 && (
                <>
                  <div className="agm-media agm-media--spaced-top">
                    {newFiles.map((f, i) => (
                      <figure
                        key={i}
                        className={`agm-pick ${i === primaryIndex ? 'is-primary' : ''}`}
                        onClick={() => setPrimaryIndex(i)}
                        title={t('اضغط لتعيين كصورة رئيسية', 'Click to set as primary')}
                      >
                        <img src={URL.createObjectURL(f)} alt="" />
                        {i === primaryIndex && (
                          <figcaption>{t('رئيسية', 'Primary')}</figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                  <p className="agm-fhint agm-fhint--tight">
                    {t('اضغط على صورة لتعيينها كرئيسية', 'Tap an image to set it as primary')}
                  </p>

                  {/* إذا مقهى جديد الصور بترفع مع إنشاء المقهى */}
                  {!isNew && (
                    <button
                      type="button"
                      className="ui-btn ui-btn--sm ui-btn--block agm-upload"
                      disabled={mediaBusy}
                      onClick={handleAddMedia}
                    >
                      {mediaBusy ? t('جار الرفع…', 'Uploading…') : t('رفع الصور', 'Upload images')}
                    </button>
                  )}
                </>
              )}
            </div>

          </aside>
        </div>
      </form>
    </PageShell>
  )
}