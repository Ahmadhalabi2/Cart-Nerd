import { useId, type ReactNode } from 'react'

export type FieldControlProps = {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

type Props = {
  label: ReactNode
  error?: string
  /** كلاس الغلاف (مثلاً auth-field) */
  className?: string
  /** كلاس رسالة الخطأ (مثلاً auth-field-error) */
  errorClassName?: string
  /** الحقل نفسه: بياخد id وaria-invalid وaria-describedby جاهزين */
  children: (control: FieldControlProps) => ReactNode
}

/**
 * مكوّن حقل مشترك: بيربط الرسالة بالحقل (aria-describedby) ويعلّم الحقل الخاطئ (aria-invalid).
 * استعمله مع react-hook-form: <Field label=… error={errors.x?.message}>{(c) => <input {...c} {...register('x')} />}</Field>
 */
export default function Field({ label, error, className, errorClassName, children }: Props) {
  const uid = useId()
  const errId = `${uid}-err`
  return (
    <label className={className} htmlFor={uid}>
      <span>{label}</span>
      {children({ id: uid, 'aria-invalid': !!error, 'aria-describedby': error ? errId : undefined })}
      {error && <p id={errId} className={errorClassName} role="alert">{error}</p>}
    </label>
  )
}
