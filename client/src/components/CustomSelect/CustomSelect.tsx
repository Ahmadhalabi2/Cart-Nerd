import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useAnchoredPanel } from '../ui/useAnchoredPanel'
import { CaretDown, Check } from '@phosphor-icons/react'
import './CustomSelect.css'

/** لون النقطة جنب الخيار (حالات الطلب مثلاً) */
export type SelectTone = 'neutral' | 'gold' | 'info' | 'blue' | 'orange' | 'success' | 'danger'

export type SelectOption = {
  label: string
  value: string
  /** أيقونة صغيرة قبل النص */
  icon?: ReactNode
  /** نقطة ملوّنة قبل النص */
  tone?: SelectTone
  /** سطر توضيحي صغير تحت النص */
  hint?: string
  disabled?: boolean
}

type CustomSelectProps = {
  placeholder: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  /** اسم الحقل لقارئ الشاشة لما ما في label ظاهر */
  ariaLabel?: string
  /** أيقونة ثابتة ببداية الزر (مثلاً أيقونة فلتر) */
  icon?: ReactNode
  /** sm: للأشرطة والجداول — md: للنماذج */
  size?: 'sm' | 'md'
  /** عرض حسب المحتوى بدل عرض كامل (للفلاتر جنب بعض) */
  inline?: boolean
  disabled?: boolean
  className?: string
}

export default function CustomSelect({
  placeholder,
  value,
  options,
  onChange,
  ariaLabel,
  icon,
  size = 'md',
  inline = false,
  disabled = false,
  className = '',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [dropUp, setDropUp] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const menuStyle = useAnchoredPanel(open, triggerRef, { maxHeight: 300, matchWidth: true, minWidth: 200 })

  const selectedIndex = options.findIndex((o) => o.value === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined

  // إغلاق عند الضغط برّا
  useEffect(() => {
    if (!open) return
    // pointerdown (مو mousedown): Safari على الآيفون ما بيطلق mousedown بنفس الوقت مع اللمس
    const onDown = (e: Event) => {
      const t = e.target as Node
      if (rootRef.current?.contains(t) || menuRef.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // الخيار النشط دايماً ظاهر بالقائمة
  useEffect(() => {
    if (!open || active < 0) return
    menuRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openMenu = () => {
    if (disabled) return
    // دايماً تنزل لتحت - ما نستخدم dropUp
    setDropUp(false)
    setActive(selectedIndex >= 0 ? selectedIndex : firstEnabled(options, 0, 1))
    setOpen(true)
  }

  const close = (focusTrigger = true) => {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }

  const choose = (i: number) => {
    const o = options[i]
    if (!o || o.disabled) return
    onChange(o.value)
    close()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openMenu()
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActive((i) => firstEnabled(options, i + 1, 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setActive((i) => firstEnabled(options, i - 1, -1))
        break
      case 'Home':
        e.preventDefault()
        setActive(firstEnabled(options, 0, 1))
        break
      case 'End':
        e.preventDefault()
        setActive(firstEnabled(options, options.length - 1, -1))
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        choose(active)
        break
      case 'Escape':
        e.preventDefault()
        close()
        break
      case 'Tab':
        close(false)
        break
      default:
        // كتابة أول حرف بتقفز للخيار المطابق
        if (e.key.length === 1) {
          const k = e.key.toLowerCase()
          const start = active + 1
          const order = [...options.keys()].map((n) => (n + start) % options.length)
          const hit = order.find((n) => !options[n].disabled && options[n].label.toLowerCase().startsWith(k))
          if (hit !== undefined) setActive(hit)
        }
    }
  }

  const classes = [
    'custom-select',
    `custom-select--${size}`,
    inline && 'custom-select--inline',
    open && 'is-open',
    dropUp && 'is-up',
    disabled && 'is-disabled',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} ref={rootRef} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className="custom-select-trigger"
        onClick={() => (open ? close() : openMenu())}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label ?? placeholder}` : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        disabled={disabled}
      >
        {icon && <span className="cs-lead" aria-hidden="true">{icon}</span>}
        {selected?.tone && <i className={`cs-dot cs-dot--${selected.tone}`} aria-hidden="true" />}
        {!selected?.tone && selected?.icon && <span className="cs-opt-icon" aria-hidden="true">{selected.icon}</span>}
        <span className={`cs-value ${!selected ? 'placeholder' : ''}`}>{selected?.label || placeholder}</span>
        <CaretDown size={15} weight="bold" className="select-chevron" aria-hidden="true" />
      </button>

      {open && menuStyle && createPortal(
      <div ref={menuRef} id={listId} className="custom-select-menu custom-select-menu--fixed" style={menuStyle} role="listbox" aria-label={ariaLabel ?? placeholder}>
        {options.map((o, i) => {
          const isSelected = o.value === value
          return (
            <div
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={isSelected}
              aria-disabled={o.disabled || undefined}
              className={['custom-select-option', isSelected && 'selected', i === active && 'is-active', o.disabled && 'is-disabled']
                .filter(Boolean)
                .join(' ')}
              onPointerEnter={(e) => e.pointerType === 'mouse' && !o.disabled && setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              {o.tone && <i className={`cs-dot cs-dot--${o.tone}`} aria-hidden="true" />}
              {o.icon && <span className="cs-opt-icon" aria-hidden="true">{o.icon}</span>}
              <span className="cs-text">
                <span className="cs-label">{o.label}</span>
                {o.hint && <small className="cs-hint">{o.hint}</small>}
              </span>
              {isSelected && <Check size={15} weight="bold" className="cs-check" aria-hidden="true" />}
            </div>
          )
        })}
      </div>,
      document.body,
      )}
    </div>
  )
}

/** أول خيار مش معطّل بالاتجاه المطلوب (وبيضل مكانه إذا وصلنا للطرف) */
function firstEnabled(options: SelectOption[], from: number, step: 1 | -1): number {
  for (let i = from; i >= 0 && i < options.length; i += step) if (!options[i].disabled) return i
  for (let i = from - step; i >= 0 && i < options.length; i -= step) if (!options[i].disabled) return i
  return -1
}
