import { Suspense, lazy, useEffect, type ComponentType } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar/Navbar'
import Footer from './components/Footer/Footer'
import OfflineNotice from './components/OfflineNotice/OfflineNotice'
import BackToTop from './components/BackToTop/BackToTop'
import PageLoader from './components/PageLoader/PageLoader'
import RouteGate from './components/RouteGate/RouteGate'
import AssistantButton from './components/AssistantButton/AssistantButton'
import { RequireAuth } from './components/ui/ui'

// الرئيسية بتنحمّل مع الحزمة الرئيسية (شاشة الإقلاع بتغطي تحميلها)
import Home from './pages/Home/Home'

/** دوال تحميل الصفحات المرجّحة (الألعاب، التفاصيل، السلة) بس، منحمّلها بالخلفية بعد ما يفتح الموقع. الباقي (والإدارة) عند الطلب */
const pageLoaders: Array<() => Promise<unknown>> = []

/**
 * باقي الصفحات بتنحمّل عند الطلب (كل صفحة بملف لحالها).
 * ما في أي تأخير مصطنع: الصفحة بتظهر أول ما توصل، و PageLoader بيبيّن بس إذا طوّلت.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page<T extends ComponentType<any>>(load: () => Promise<{ default: T }>, prefetch = false) {
  if (prefetch) pageLoaders.push(load)
  return lazy(load)
}

/** بعد ما يرتاح المتصفح، منحمّل ملفات الصفحات بالخلفية واحد ورا التاني */
function usePrefetchPages() {
  useEffect(() => {
    const idle: (cb: () => void) => number =
      window.requestIdleCallback ?? ((cb) => window.setTimeout(cb, 1500))
    let cancelled = false
    let i = 0
    const next = () => {
      if (cancelled || i >= pageLoaders.length) return
      pageLoaders[i++]().catch(() => {}).finally(() => idle(next))
    }
    const start = window.setTimeout(() => idle(next), 2000)
    return () => {
      cancelled = true
      window.clearTimeout(start)
    }
  }, [])
}

const Games = page(() => import('./pages/Games/Games'), true)
const Cafes = page(() => import('./pages/Cafes/Cafes'))

const GameDetailsPage = page(() => import('./pages/GameDetails/GameDetailsPage'), true)
const CafeDetails = page(() => import('./pages/Cafes/CafeDetails'))
const Cart = page(() => import('./pages/Cart/Cart'), true)
const Favorites = page(() => import('./pages/Favorites/Favorites'))
const Checkout = page(() => import('./pages/Checkout/Checkout'))
const Login = page(() => import('./pages/Auth/Login'))
const Register = page(() => import('./pages/Auth/Register'))
const Auth = page(() => import('./pages/Auth/Auth'))
const VerifyOtp = page(() => import('./pages/Auth/VerifyOtp'))
const Account = page(() => import('./pages/Account/Account'))
const Orders = page(() => import('./pages/Orders/Orders'))
const OrderDetails = page(() => import('./pages/Orders/OrderDetails'))
const AdminOrders = page(() => import('./pages/Admin/AdminOrders'))
const AdminOrderDetails = page(() => import('./pages/Admin/AdminOrderDetails'))
const AdminCategories = page(() => import('./pages/Admin/AdminCategories'))
const AdminDashboard = page(() => import('./pages/Admin/AdminDashboard'))
const AdminGames = page(() => import('./pages/Admin/AdminGames'))
const AdminGameEdit = page(() => import('./pages/Admin/AdminGameEdit'))
const AdminSubscriptions = page(() => import('./pages/Admin/AdminSubscriptions'))
const AdminCafes = page(() => import('./pages/Admin/AdminCafes'))
const AdminCafeEdit = page(() => import('./pages/Admin/AdminCafeEdit'))
const AdminCafeApplications = page(() => import('./pages/Admin/AdminCafeApplications'))
const Subscriptions = page(() => import('./pages/Subscriptions/Subscriptions'))
const SubscriptionSelect = page(() => import('./pages/Subscriptions/SubscriptionSelect'))
const Quiz = page(() => import('./pages/Quiz/Quiz'))
const About = page(() => import('./pages/About/About'))
const HowItWorks = page(() => import('./pages/HowItWorks/HowItWorks'))
const RentalPolicy = page(() => import('./pages/RentalPolicy/RentalPolicy'))
const PurchasePolicy = page(() => import('./pages/PurchasePolicy/PurchasePolicy'))
const QrInvite = page(() => import('./pages/QrInvite/QrInvite'))
const NotFound = page(() => import('./pages/NotFound/NotFound'))

/** يرجع لأعلى الصفحة عند تغيير المسار (بدون الـ hash) */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    // فوري: الـ smooth scroll العام كان يخلّي كل تنقّل يمرّر الصفحة لفوق ببطء
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  usePrefetchPages()

  return (
    <>
      <ScrollToTop />
      <Navbar />

      <RouteGate>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/games" element={<Games />} />
          <Route path="/games/:id" element={<GameDetailsPage />} />

          <Route path="/cafes" element={<Cafes />} />
          <Route path="/cafes/:id" element={<CafeDetails />} />

          <Route path="/cart" element={<Cart />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/quiz" element={<Quiz />} />
          {/* صفحة QR البوستر (Demo Day): لازم تضل شغالة، البوستر مطبوع */}
          <Route path="/qr-invite" element={<QrInvite />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/subscriptions/:id/games" element={<RequireAuth><SubscriptionSelect /></RequireAuth>} />
          <Route path="/about" element={<About />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/rental-policy" element={<RentalPolicy />} />
        <Route path="/purchase-policy" element={<PurchasePolicy />} />

          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/verify" element={<VerifyOtp />} />

          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
          <Route path="/orders/:id" element={<RequireAuth><OrderDetails /></RequireAuth>} />

          <Route path="/admin" element={<RequireAuth admin><AdminDashboard /></RequireAuth>} />
          <Route path="/admin/orders" element={<RequireAuth admin><AdminOrders /></RequireAuth>} />
          <Route path="/admin/orders/:id" element={<RequireAuth admin><AdminOrderDetails /></RequireAuth>} />
          <Route path="/admin/categories" element={<RequireAuth admin><AdminCategories /></RequireAuth>} />
        <Route path="/admin/games" element={<RequireAuth admin><AdminGames /></RequireAuth>} />
        <Route path="/admin/games/:id" element={<RequireAuth admin><AdminGameEdit /></RequireAuth>} />
        <Route path="/admin/subscriptions" element={<RequireAuth admin><AdminSubscriptions /></RequireAuth>} />
        <Route path="/admin/cafes" element={<RequireAuth admin><AdminCafes /></RequireAuth>} />
        <Route path="/admin/cafes/:id" element={<RequireAuth admin><AdminCafeEdit /></RequireAuth>} />
        <Route path="/admin/cafe-applications" element={<RequireAuth admin><AdminCafeApplications /></RequireAuth>} />

          {/* أي مسار مش معرّف (متل /stores القديمة) بيوصل للـ 404 تلقائياً.
              لما تنبني صفحة، ضيف الـ Route تبعها هون قبل الـ "*". */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      </RouteGate>

      <Footer />
      <BackToTop />
      <OfflineNotice />
      <AssistantButton />
    </>
  )
}
