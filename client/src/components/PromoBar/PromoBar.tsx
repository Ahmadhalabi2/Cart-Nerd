// Hidden on purpose, kept for later: to show it again, render <PromoBar /> under the Navbar in App.tsx.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from '@phosphor-icons/react'
import { useAuth } from '../../context/AuthContext'
import { usePreferences } from '../../context/PreferencesContext'
import './PromoBar.css'

/** غيّر النسخة لما تتغيّر الرسائل، فيرجع الشريط يظهر للي سكّره قبل */
const STORAGE_KEY = 'kart-promo-dismissed:v1'

const readDismissed = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * شريط إعلاني رفيع تحت الناف بار بيتحرك بهدوء.
 * - بيوقف عند المرور أو التركيز بالكيبورد، ومع «تقليل الحركة» بيصير ثابت.
 * - اتجاه الحركة حسب اللغة (RTL/LTR). زر الإغلاق بيحفظ اختيار الزائر.
 * - بيختفي عند الأدمن. النصوص ثابتة (بلا باك إند).
 */
export default function PromoBar() {
  const { t } = usePreferences()
  const { isAdmin } = useAuth()
  const [dismissed, setDismissed] = useState(readDismissed)

  const messages = useMemo(
    () => [
      { text: t('🚚 توصيل واستلام مجاني مع الاشتراكات', '🚚 Free delivery & pickup with subscriptions'), to: '/subscriptions' },
      { text: t('🔄 بدّل ألعابك مجاناً كل أسبوع', '🔄 Swap your games for free every week'), to: '/subscriptions' },
      { text: t('🎲 ألعاب جديدة بتنضاف بالمكتبة', '🎲 New games keep joining the library'), to: '/games?sort=newest' },
      { text: t('☕ العب مع لمّتك بالمقاهي الشريكة', '☕ Play with your crew at our partner cafés'), to: '/cafes' },
    ],
    [t],
  )

  if (isAdmin || dismissed) return null

  const close = () => {
    setDismissed(true)
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* التخزين غير متاح: بس بنخفيه لهالجلسة */
    }
  }

  return (
    <div className="promo" role="region" aria-label={t('عروض وإعلانات', 'Announcements')}>
      <div className="promo-viewport">
        <div className="promo-track">
          {/* النسخة الأولى للقارئ والكيبورد، والباقي للتكرار المتصل على الشاشات العريضة (مخفية عن قارئ الشاشة) */}
          {[0, 1, 2, 3].map((n) => (
            <ul className="promo-list" key={n} aria-hidden={n > 0 || undefined}>
              {messages.map((m) => (
                <li key={m.to + m.text}>
                  <Link to={m.to} tabIndex={n > 0 ? -1 : undefined}>
                    {m.text}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <button type="button" className="promo-close" onClick={close} aria-label={t('إخفاء الشريط', 'Dismiss banner')}>
        <X size={14} weight="bold" aria-hidden="true" />
      </button>
    </div>
  )
}
