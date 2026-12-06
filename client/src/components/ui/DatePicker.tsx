import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAnchoredPanel } from './useAnchoredPanel'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import './DatePicker.css'

const DAYS_AR = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']
const MONTHS_AR = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
]

function toYMD(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parseYMD(s: string): Date | null {
  if (!s) return null
  const [y, m, d] = s.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return isNaN(date.getTime()) ? null : date
}

interface DatePickerProps {
  value: string        // YYYY-MM-DD
  onChange: (v: string) => void
  min?: string         // YYYY-MM-DD
  max?: string         // YYYY-MM-DD
  placeholder?: string
  id?: string
  /** للفلاتر: بيسمح باختيار تواريخ ماضية (الافتراضي: من اليوم وطالع) */
  allowPast?: boolean
  /** بيظهر زر «مسح» بالتقويم لما يكون في تاريخ مختار */
  onClear?: () => void
}

export default function DatePicker({ value, onChange, min, max, placeholder = 'اختر تاريخ', id, allowPast = false, onClear }: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelStyle = useAnchoredPanel(open, triggerRef, { width: 280, maxHeight: 340 })

  const selected = parseYMD(value)
  const minDate = parseYMD(min ?? '') ?? (allowPast ? null : new Date())
  minDate?.setHours(0, 0, 0, 0)
  const maxDate = parseYMD(max ?? '')
  maxDate?.setHours(0, 0, 0, 0)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [viewYear, setViewYear] = useState(() => selected?.getFullYear() ?? today.getFullYear())
  const [viewMonth, setViewMonth] = useState(() => selected?.getMonth() ?? today.getMonth())

  // إغلاق عند الكبس برا
  useEffect(() => {
    function onDown(e: Event) {
      const t = e.target as Node
      if (ref.current?.contains(t) || panelRef.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  function toggle() {
    setOpen(o => !o)
  }

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }

  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  function selectDay(day: number) {
    const d = new Date(viewYear, viewMonth, day)
    onChange(toYMD(d))
    setOpen(false)
  }

  // بناء الأيام
  const firstDay = new Date(viewYear, viewMonth, 1).getDay() // 0=أحد
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  // نكمل لصف كامل
  while (cells.length % 7 !== 0) cells.push(null)

  function isDisabled(day: number) {
    const d = new Date(viewYear, viewMonth, day)
    d.setHours(0, 0, 0, 0)
    return (minDate != null && d < minDate) || (maxDate != null && d > maxDate)
  }

  function isSelected(day: number) {
    if (!selected) return false
    return selected.getFullYear() === viewYear &&
      selected.getMonth() === viewMonth &&
      selected.getDate() === day
  }

  function isToday(day: number) {
    return today.getFullYear() === viewYear &&
      today.getMonth() === viewMonth &&
      today.getDate() === day
  }

  const displayValue = selected
    ? `${selected.getDate()} ${MONTHS_AR[selected.getMonth()]} ${selected.getFullYear()}`
    : ''

  return (
    <div className="dp-wrap" ref={ref}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className={`dp-trigger${open ? ' open' : ''}`}
        onClick={() => toggle()}
        aria-haspopup="true"
        aria-expanded={open}
      >
        <span className={displayValue ? '' : 'dp-placeholder'}>{displayValue || placeholder}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={`dp-icon${open ? ' flipped' : ''}`}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open && panelStyle && createPortal(
        <div ref={panelRef} className="dp-panel dp-panel--fixed" style={panelStyle} role="dialog" aria-label="التقويم">
          {/* header */}
          <div className="dp-header">
            <button type="button" className="dp-nav" onClick={nextMonth} aria-label="الشهر التالي">
              <CaretRight size={14} weight="bold" />
            </button>
            <span className="dp-month-label">
              {MONTHS_AR[viewMonth]} {viewYear}
            </span>
            <button type="button" className="dp-nav" onClick={prevMonth} aria-label="الشهر السابق">
              <CaretLeft size={14} weight="bold" />
            </button>
          </div>

          {/* أيام الأسبوع */}
          <div className="dp-weekdays">
            {DAYS_AR.map((d) => <span key={d} className="dp-weekday">{d}</span>)}
          </div>

          {/* الأيام */}
          <div className="dp-grid">
            {cells.map((day, i) =>
              day === null ? (
                <span key={`e-${i}`} />
              ) : (
                <button
                  key={day}
                  type="button"
                  className={`dp-day${isSelected(day) ? ' selected' : ''}${isToday(day) ? ' today' : ''}${isDisabled(day) ? ' disabled' : ''}`}
                  onClick={() => !isDisabled(day) && selectDay(day)}
                  disabled={isDisabled(day)}
                  aria-label={`${day} ${MONTHS_AR[viewMonth]}`}
                  aria-pressed={isSelected(day)}
                >
                  {day}
                </button>
              )
            )}
          </div>

          {onClear && selected && (
            <button type="button" className="dp-clear" onClick={() => { onClear(); setOpen(false) }}>
              مسح التاريخ
            </button>
          )}
        </div>,
        document.body,
      )}
    </div>
  )
}
