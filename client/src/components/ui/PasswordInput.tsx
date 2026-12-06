import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeSlash } from '@phosphor-icons/react'
import { usePreferences } from '../../context/PreferencesContext'
import './PasswordInput.css'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

/**
 * حقل كلمة سر مع زر عين لإظهارها/إخفائها.
 * بياخد نفس خصائص <input> العادي (value, onChange, autoComplete, aria-*…).
 */
const PasswordInput = forwardRef<HTMLInputElement, Props>(function PasswordInput({ id, className = '', ...props }, ref) {
  const { t } = usePreferences()
  const [visible, setVisible] = useState(false)
  const autoId = useId()
  const inputId = id ?? autoId

  return (
    <span className="pw-field">
      <input {...props} ref={ref} id={inputId} className={className} type={visible ? 'text' : 'password'} dir="ltr" spellCheck={false} />
      <button
        type="button"
        className="pw-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t('إخفاء كلمة السر', 'Hide password') : t('إظهار كلمة السر', 'Show password')}
        aria-pressed={visible}
        aria-controls={inputId}
        title={visible ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}
      >
        {visible ? <EyeSlash size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </button>
    </span>
  )
})

export default PasswordInput
