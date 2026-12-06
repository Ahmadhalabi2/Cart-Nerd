import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Field from '../../components/ui/Field'
import { tr } from '../../lib/i18n'
import { FloppyDisk } from '@phosphor-icons/react'
import { FormError } from '../../components/ui/ui'
import type { Address, AddressInput } from '../../lib/types'
import { usePreferences } from '../../context/PreferencesContext'

// مركز دمشق — الباك إند يلزم location لكن ما منعرضه للمستخدم
const DEFAULT_LOCATION = { latitude: 33.5138, longitude: 36.2765 }

interface Props {
  initial?: Address
  submitLabel: string
  onSubmit: (input: AddressInput) => Promise<void>
  onCancel?: () => void
}

const addressSchema = () =>
  z.object({
    city: z.string().trim().min(1, tr('اكتب المدينة.', 'Enter the city.')).max(100),
    address: z.string().trim().min(1, tr('اكتب العنوان التفصيلي.', 'Enter the street address.')).max(1000),
    notes: z.string().max(1000),
  })
type AddressValues = z.infer<ReturnType<typeof addressSchema>>

export default function AddressForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const { t } = usePreferences()
  const form = useForm<AddressValues>({
    resolver: (values, ctx, opts) => zodResolver(addressSchema())(values, ctx, opts),
    defaultValues: { city: initial?.city ?? t('دمشق', 'Damascus'), address: initial?.address ?? '', notes: initial?.notes ?? '' },
    shouldFocusError: true,
  })
  const errors = form.formState.errors
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(values: AddressValues) {
    setError(null)
    setSaving(true)
    try {
      await onSubmit({
        address: values.address.trim(),
        city: values.city.trim(),
        notes: values.notes.trim() || null,
        location: initial?.location ?? DEFAULT_LOCATION,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('تعذّر حفظ العنوان.', "Couldn't save the address."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="ui-form" onSubmit={form.handleSubmit(submit)} noValidate>
      <div className="ui-form-row">
        <Field className="ui-field" errorClassName="ui-field-error" label={t('المدينة', 'City')} error={errors.city?.message}>
          {(c) => <input {...c} {...form.register('city')} maxLength={100} />}
        </Field>
        <Field className="ui-field" errorClassName="ui-field-error" label={t('العنوان التفصيلي', 'Street address')} error={errors.address?.message}>
          {(c) => <input {...c} {...form.register('address')} maxLength={1000} placeholder={t('المزة، بناء 12، طابق 3', 'Mazzeh, Building 12, Floor 3')} />}
        </Field>
      </div>

      <Field className="ui-field" label={t('ملاحظات للتوصيل (اختياري)', 'Delivery notes (optional)')}>
        {(c) => <input {...c} {...form.register('notes')} maxLength={1000} placeholder={t('اتصل قبل الوصول', 'Call before arriving')} />}
      </Field>

      <FormError message={error} />

      <div className="ui-page-actions">
        <button type="submit" className="ui-btn ui-btn--sm" disabled={saving}>
          <FloppyDisk size={14} /> {saving ? t('جارٍ الحفظ...', 'Saving...') : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={onCancel}>
            {t('إلغاء', 'Cancel')}
          </button>
        )}
      </div>
    </form>
  )
}

export const formatAddress = (a: Pick<Address, 'city' | 'address' | 'notes'>) =>
  [a.city, a.address].filter(Boolean).join(' - ') + (a.notes ? ` (${a.notes})` : '')
