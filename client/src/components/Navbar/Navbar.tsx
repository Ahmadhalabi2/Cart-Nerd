import { Link, NavLink } from 'react-router-dom'
import { DiceFive, List, Moon, SignIn, Storefront, Sun, Tote, Translate, User, UserPlus, X } from '@phosphor-icons/react'
import { useCallback, useState } from 'react'

import logoImg from '../../assets/images/logo.svg'
import logoLightImg from '../../assets/images/كرت ونرد معدلcopy.svg'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import { usePreferences } from '../../context/PreferencesContext'
import { useHomeLink } from '../../lib/useHomeLink'
import { useAdminPending } from '../../lib/useAdminPending'
import './Navbar.css'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { theme, language, toggleTheme, toggleLanguage, t } = usePreferences()
  const { user, isAdmin } = useAuth()
  const { count } = useCart()
  const closeMenu = useCallback(() => setOpen(false), [])
  const pending = useAdminPending(isAdmin)
  const onHomeClick = useHomeLink(closeMenu)

  // المدير بيشوف أدوات الإدارة بس: بلا روابط الموقع العامة وبلا سلة (حسابات الإدارة ما بتطلب)
  const links: { to: string; label: string; badge?: number }[] = isAdmin
    ? [
        { to: '/admin', label: t('لوحة التحكم', 'Dashboard') },
        { to: '/admin/games', label: t('الألعاب', 'Games') },
        { to: '/admin/orders', label: t('الطلبات', 'Orders'), badge: pending?.orders },
        { to: '/admin/cafes', label: t('المقاهي', 'Cafés') },
        { to: '/admin/subscriptions', label: t('الاشتراكات', 'Subscriptions'), badge: pending?.subscriptions },
        { to: '/admin/cafe-applications', label: t('طلبات المقاهي', 'Café applications'), badge: pending?.cafe_applications },
      ]
    : [
        { to: '/', label: t('الرئيسية', 'Home') },
        { to: '/games', label: t('الألعاب', 'Games') },
        { to: '/quiz', label: t('محتار؟', 'Not sure?') },
        { to: '/cafes', label: t('المقاهي', 'Cafés') },
        { to: '/subscriptions', label: t('اشتراكاتنا', 'Subscriptions') },
        { to: '/how-it-works', label: t('كيف تشتغل؟', 'How it works') },
        { to: '/about', label: t('عن كرت ونرد', 'About') },
      ]

  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <Link
          to={isAdmin ? '/admin' : '/'}
          className="brand"
          aria-label={isAdmin ? t('كرت ونرد - لوحة التحكم', 'Kart W Nard - Dashboard') : t('كرت ونرد - الرئيسية', 'Kart W Nard - Home')}
          onClick={isAdmin ? closeMenu : onHomeClick}
        >
          <img src={theme === 'light' ? logoLightImg : logoImg} alt={t('كرت ونرد', 'Kart W Nard')} className="brand-logo" />
        </Link>

        <nav className={`nav-links${isAdmin ? ' nav-links--admin' : ''}${open ? ' is-open' : ''}`} aria-label={t('القائمة الرئيسية', 'Main menu')}>
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/' || link.to === '/admin'} onClick={link.to === '/' ? onHomeClick : closeMenu}>
              {link.label}
              {!!link.badge && (
                <span className="nav-link-dot" aria-label={t(`${link.badge} معلّق`, `${link.badge} pending`)}>
                  {link.badge > 99 ? '99+' : link.badge}
                </span>
              )}
            </NavLink>
          ))}

          {!user && (
            <div className="nav-auth-mobile">
              <Link className="nav-auth-btn nav-auth-btn--ghost" to="/auth?tab=login" onClick={closeMenu}>
                <SignIn size={18} aria-hidden="true" />
                {t('تسجيل الدخول', 'Log in')}
              </Link>
              <Link className="nav-auth-btn nav-auth-btn--primary" to="/auth" onClick={closeMenu}>
                <UserPlus size={18} aria-hidden="true" />
                {t('إنشاء حساب', 'Sign up')}
              </Link>
            </div>
          )}
        </nav>

        <div className="nav-actions">
          {isAdmin && (
            <Link to="/" className="nav-play-btn nav-site-btn" aria-label={t('عرض الموقع', 'View site')}>
              <Storefront size={18} weight="fill" className="nav-play-icon" aria-hidden="true" />
              <span className="nav-play-label">{t('عرض الموقع', 'View site')}</span>
            </Link>
          )}
          {!isAdmin && (
            <Link to="/games" className="nav-play-btn" aria-label={t('تصفّح الألعاب', 'Browse games')}>
              <DiceFive size={18} weight="fill" className="nav-play-icon" aria-hidden="true" />
              <span className="nav-play-label">{t('العب هلأ', 'Play Now')}</span>
            </Link>
          )}
          <button
            className="icon-btn"
            aria-label={language === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
            title={language === 'ar' ? 'English' : 'العربية'}
            lang={language === 'ar' ? 'en' : 'ar'}
            onClick={toggleLanguage}
          >
            <Translate size={20} />
          </button>

          <button className="icon-btn" aria-label={theme === 'dark' ? t('الوضع النهاري', 'Light mode') : t('الوضع الليلي', 'Dark mode')} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          {!isAdmin && (
            <>
              <Link className="icon-btn" to="/cart" aria-label={t(`السلة، ${count} عناصر`, `Cart, ${count} ${count === 1 ? 'item' : 'items'}`)}>
                <Tote size={20} />
                {count > 0 && <span className="nav-badge">{count > 99 ? '99+' : count}</span>}
              </Link>
            </>
          )}

          {user ? (
            <Link className="icon-btn nav-user" to="/account" aria-label={t(`حسابي: ${user.name}`, `My account: ${user.name}`)} title={user.name}>
              <span aria-hidden="true">{user.name?.trim().charAt(0) || '?'}</span>
            </Link>
          ) : (
            <Link
              className="icon-btn"
              to="/auth"
              aria-label={t('تسجيل الدخول / إنشاء حساب', 'Sign in / Sign up')}
            >
              <User size={20} weight="bold" />
            </Link>
          )}
        </div>

        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label={open ? t('إغلاق القائمة', 'Close menu') : t('فتح القائمة', 'Open menu')} aria-expanded={open}>
          {open ? <X size={22} /> : <List size={22} />}
        </button>
      </div>
    </header>
  )
}