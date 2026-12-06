import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { IconContext } from '@phosphor-icons/react'
import App from './App'
import { PreferencesProvider } from './context/PreferencesContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { ToastProvider } from './context/ToastContext'
import { ConfirmProvider } from './context/ConfirmContext'
import './styles/variables.css'
import './styles/global.css'
import './components/ui/ui.css'

const queryClient = new QueryClient()

/** يربط السلة بالمستخدم الحالي — لازم يكون داخل AuthProvider */
function CartBridge({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  return <CartProvider userId={user?.id ?? null} isCustomer={user?.role === 'CUSTOMER'}>{children}</CartProvider>
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <IconContext.Provider value={{ weight: 'bold' }}>
      <PreferencesProvider>
        <ToastProvider>
          <ConfirmProvider>
            <AuthProvider>
              <CartBridge>
                <App />
              </CartBridge>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </PreferencesProvider>
      </IconContext.Provider>
    </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)

// إخفاء شاشة الإقلاع بعد أول رسم للتطبيق، مع حد أدنى للعرض لتبان الهوية بشكل مريح
// للمعاينة: افتح أي صفحة بـ ?splash=14 وبيضل اللودر ظاهر 14 ثانية (حتى 15) لتشوف دورته كاملة؛ بدونها 13.5 ثانية (دورة الحركة كاملة)
const splashParam = Number(new URLSearchParams(window.location.search).get('splash'))
const MIN_SPLASH_MS = splashParam > 0 ? Math.min(splashParam, 15) * 1000 : 13500
const hideSplash = () => {
  const splash = document.getElementById('boot-splash')
  if (!splash) return
  splash.classList.add('is-done')
  splash.addEventListener('transitionend', () => splash.remove(), { once: true })
  window.setTimeout(() => splash.remove(), 800) // احتياط لو ما انطلق transitionend
}
requestAnimationFrame(() => window.setTimeout(hideSplash, Math.max(0, MIN_SPLASH_MS - performance.now())))
