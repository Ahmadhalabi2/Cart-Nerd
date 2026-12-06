import { Link } from 'react-router-dom'
import { EnvelopeSimple, FacebookLogo, InstagramLogo, MapPin, Phone, WhatsappLogo } from '@phosphor-icons/react'
import logoImg from '../../assets/images/logo.svg'
// نسخة الوضع النهاري: حروف بيضا بإطار بنفسجي (بتبين على الخلفية الفاتحة)
import logoLightImg from '../../assets/images/logo-light.svg'
import { useAuth } from '../../context/AuthContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useHomeLink } from '../../lib/useHomeLink'
import './Footer.css'

// href: the real account (opens in a new tab). Without one, the icon goes to the "coming soon" page.
const SOCIALS: { label: string; Icon: typeof InstagramLogo; href?: string }[] = [
  { label: 'Instagram', Icon: InstagramLogo, href: 'https://www.instagram.com/kart.w.nard' },
  { label: 'Facebook', Icon: FacebookLogo },
  { label: 'WhatsApp', Icon: WhatsappLogo },
]

export default function Footer() {
  const onHomeClick = useHomeLink()
  const { t, theme } = usePreferences()
  const { isAdmin } = useAuth()

  const NAV = [
    { to: '/games', label: t('الألعاب', 'Games') },
    { to: '/cafes', label: t('المقاهي', 'Cafés') },
    { to: '/quiz', label: t('محتار؟', 'Not sure?') },
    { to: '/about', label: t('عن كرت ونرد', 'About') },
    { to: '/how-it-works', label: t('كيف تشتغل؟', 'How it works') },
    { to: '/rental-policy', label: t('سياسة الاستئجار', 'Rental policy') },
    { to: '/purchase-policy', label: t('سياسة الشراء', 'Purchase policy') },
  ]

  // المدير: فوتر مختصر (سطر الحقوق بس) بلا روابط الموقع العامة
  if (isAdmin) {
    return (
      <footer className="footer footer--admin">
        <div className="container footer-bottom">
          <span>{t('© 2026 كرت ونرد — لوحة الإدارة', '© 2026 Kart W Nard — Admin panel')}</span>
          <Link to="/" className="footer-admin-link">{t('عرض الموقع', 'View site')}</Link>
        </div>
      </footer>
    )
  }

  return (
    <footer className="footer">
      <div className="container">
        {/* الصف الأول: الهوية + التواصل الاجتماعي */}
        <div className="footer-top">
          <div className="footer-brand">
            <Link to="/" aria-label={t('كرت ونرد - الرئيسية', 'Kart W Nard - Home')} onClick={onHomeClick}>
              <img src={theme === 'light' ? logoLightImg : logoImg} alt={t('كرت ونرد', 'Kart W Nard')} className="footer-logo" />
            </Link>
            <p>
              {t(
                'منصة سورية لتأجير وشراء ألعاب الطاولة، لنرجّع روح اللمة لكل بيت وكافيه ومناسبة.',
                'A Syrian platform for renting and buying board games, bringing back the joy of getting together to every home, café, and occasion.',
              )}
            </p>
          </div>

          <div className="footer-socials" aria-label={t('تابعنا', 'Follow us')}>
            {SOCIALS.map(({ label, Icon, href }) =>
              href ? (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                  <Icon size={18} />
                </a>
              ) : (
                <Link key={label} to="/not-found-social" aria-label={label}>
                  <Icon size={18} />
                </Link>
              ),
            )}
          </div>
        </div>

        {/* الصف الثاني: الروابط + معلومات التواصل */}
        <div className="footer-mid">
          <nav className="footer-nav" aria-label={t('روابط الفوتر', 'Footer links')}>
            <Link to="/" onClick={onHomeClick}>
              {t('الرئيسية', 'Home')}
            </Link>
            {NAV.map((l) => (
              <Link key={l.to} to={l.to}>
                {l.label}
              </Link>
            ))}
          </nav>

          <address className="footer-contact">
            <span>
              <MapPin size={15} aria-hidden="true" /> {t('دمشق-العفيف', 'Damascus - Afif')}
            </span>
            <a href="tel:+963933456789" dir="ltr">
              <Phone size={15} aria-hidden="true" /> 0940000094
            </a>
            <a href="mailto:salam@kartwnard.sy" dir="ltr">
              <EnvelopeSimple size={15} aria-hidden="true" /> kartwnard@gmail.com
            </a>
          </address>
        </div>

        {/* الشريط السفلي */}
        <div className="footer-bottom">
          <span>{t('© 2026 كرت ونرد — جميع الحقوق محفوظة.', '© 2026 Kart W Nard — All rights reserved.')}</span>
          <span>{t('صُمّم بحب لكل محبي ألعاب الطاولة 🎲', 'Made with love for board game fans everywhere 🎲')}</span>
        </div>
      </div>
    </footer>
  )
}
