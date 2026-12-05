import React, { useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowRight, CalendarCheck, CheckCircle, Clock,
  Heart, Sparkle, Star, UsersThree,
  Info,
} from '@phosphor-icons/react'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'
import { useUndoSend } from '../../components/UndoSend/UndoSend'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { cafeApplicationsApi, packagesApi, subscriptionsApi } from '../../lib/endpoints'
import type { CafeApplication, Package } from '../../lib/types'
import DatePicker from '../../components/ui/DatePicker'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import './Subscriptions.css'

/** يصعد الصفحة لأعلى عند تغيير الـ dep */
function useScrollTop(dep: unknown) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [dep])
}


interface StaticGame {
  id: number
  name: string
  category: string
  description: string
  purchase_price: string
  rental_price_per_day: string
  min_players: number
  max_players: number
  play_duration_minutes: number
  tier: 'A' | 'B' | 'C'
  rating: number
}

const STATIC_GAMES: StaticGame[] = [
  // Tier A
  { id: 1,  name: 'مونوبولي',          category: 'استراتيجية',        description: 'لعبة اقتصادية تعتمد على شراء العقارات وتطويرها وإدارة الأموال بهدف إفلاس المنافسين.',     purchase_price: '35.00', rental_price_per_day: '4.50', min_players: 2, max_players: 6,  play_duration_minutes: 120, tier: 'A', rating: 4.8 },
  { id: 2,  name: 'أونو',              category: 'حفلات ولمات',       description: 'لعبة بطاقات سريعة وممتعة تطابق الألوان والأرقام مع حركات أكشن تقلب النص.',              purchase_price: '8.50',  rental_price_per_day: '1.50', min_players: 2, max_players: 10, play_duration_minutes: 30,  tier: 'A', rating: 4.9 },
  { id: 3,  name: 'القطط المتفجرة',   category: 'حفلات ولمات',       description: 'لعبة بطاقات مضحكة تعتمد على تجنب بطاقة القط المنفجر واستخدام بطاقات الحماية.',           purchase_price: '15.00', rental_price_per_day: '2.00', min_players: 2, max_players: 5,  play_duration_minutes: 20,  tier: 'A', rating: 4.7 },
  { id: 4,  name: 'جنغا',             category: 'حفلات ولمات',       description: 'لعبة توازن تتطلب إزالة القطع الخشبية من البرج وإعادة وضعها دون إسقاطه.',               purchase_price: '12.00', rental_price_per_day: '2.00', min_players: 2, max_players: 8,  play_duration_minutes: 25,  tier: 'A', rating: 4.6 },
  { id: 5,  name: 'مكعب روبيك',       category: 'ألغاز',             description: 'مكعب ألغاز ثلاثي الأبعاد يتطلب ترتيب الألوان على جميع الأوجه.',                        purchase_price: '7.00',  rental_price_per_day: '1.00', min_players: 1, max_players: 1,  play_duration_minutes: 20,  tier: 'A', rating: 4.5 },
  { id: 6,  name: 'خمّن من؟',         category: 'أطفال',             description: 'لعبة تخمين الشخصيات باستخدام الأسئلة التي تكون إجابتها نعم أو لا.',                   purchase_price: '20.00', rental_price_per_day: '2.50', min_players: 2, max_players: 2,  play_duration_minutes: 20,  tier: 'A', rating: 4.6 },
  { id: 7,  name: 'أربعة في صف',      category: 'أطفال',             description: 'لعبة تنافسية تعتمد على وضع الأقراص ومحاولة تكوين أربعة أقراص متصلة.',                 purchase_price: '13.00', rental_price_per_day: '1.75', min_players: 2, max_players: 2,  play_duration_minutes: 15,  tier: 'A', rating: 4.7 },
  { id: 8,  name: 'دومينو',           category: 'كلاسيكيات',         description: 'لعبة قطع الدومينو التي تعتمد على مطابقة الأرقام وبناء سلسلة من القطع.',                 purchase_price: '9.50',  rental_price_per_day: '1.50', min_players: 2, max_players: 4,  play_duration_minutes: 30,  tier: 'A', rating: 4.5 },
  { id: 9,  name: 'ورق الشدة',        category: 'كلاسيكيات',         description: 'مجموعة أوراق لعب كلاسيكية مناسبة للعديد من ألعاب الورق المعروفة.',                     purchase_price: '5.00',  rental_price_per_day: '0.75', min_players: 2, max_players: 6,  play_duration_minutes: 45,  tier: 'A', rating: 4.4 },
  // Tier B
  { id: 10, name: 'كاتان',            category: 'استراتيجية',        description: 'لعبة استراتيجية لبناء المستوطنات وجمع الموارد والتبادل التجاري مع اللاعبين.',            purchase_price: '42.00', rental_price_per_day: '5.00', min_players: 3, max_players: 4,  play_duration_minutes: 90,  tier: 'B', rating: 4.9 },
  { id: 11, name: 'تذكرة القطار',     category: 'استراتيجية',        description: 'لعبة تخطيط تعتمد على بناء خطوط السكك الحديدية وربط المدن وتحقيق الأهداف.',             purchase_price: '40.00', rental_price_per_day: '4.75', min_players: 2, max_players: 5,  play_duration_minutes: 60,  tier: 'B', rating: 4.8 },
  { id: 12, name: 'تويستر',           category: 'حفلات ولمات',       description: 'لعبة حركة وتوازن يضع فيها اللاعبون أيديهم وأقدامهم على دوائر ملونة.',                  purchase_price: '18.00', rental_price_per_day: '2.50', min_players: 2, max_players: 4,  play_duration_minutes: 30,  tier: 'B', rating: 4.6 },
  { id: 13, name: 'تحدي سودوكو',      category: 'ألغاز',             description: 'لعبة ألغاز رقمية تعتمد على ملء الشبكة بالأرقام دون تكرار في الصفوف والأعمدة.',         purchase_price: '9.00',  rental_price_per_day: '1.25', min_players: 1, max_players: 1,  play_duration_minutes: 45,  tier: 'B', rating: 4.5 },
  { id: 14, name: 'العقل المدبر',     category: 'ألغاز',             description: 'لعبة استنتاج تعتمد على اكتشاف تسلسل الألوان السري باستخدام التخمين والتحليل.',          purchase_price: '14.00', rental_price_per_day: '2.00', min_players: 2, max_players: 2,  play_duration_minutes: 30,  tier: 'B', rating: 4.6 },
  { id: 15, name: 'طاولة الزهر',      category: 'كلاسيكيات',         description: 'لعبة الطاولة التقليدية التي تعتمد على النرد وتحريك الأحجار وإخراجها.',                  purchase_price: '17.00', rental_price_per_day: '2.50', min_players: 2, max_players: 2,  play_duration_minutes: 40,  tier: 'B', rating: 4.7 },
  { id: 16, name: 'ديكسيت',           category: 'عائلية',            description: 'لعبة خيالية تعتمد على وصف الصور وتخمين البطاقة التي اختارها الراوي.',                   purchase_price: '30.00', rental_price_per_day: '3.50', min_players: 3, max_players: 6,  play_duration_minutes: 35,  tier: 'B', rating: 4.8 },
  { id: 17, name: 'سيكوينس',          category: 'عائلية',            description: 'لعبة لوحية تجمع بين أوراق اللعب وتكوين تسلسلات من الرموز على اللوحة.',                   purchase_price: '25.00', rental_price_per_day: '3.00', min_players: 2, max_players: 12, play_duration_minutes: 40,  tier: 'B', rating: 4.7 },
  { id: 18, name: 'سكرابل',           category: 'كلمات وثقافة عامة', description: 'لعبة كلمات تعتمد على تكوين الكلمات باستخدام الأحرف وجمع النقاط.',                       purchase_price: '24.00', rental_price_per_day: '3.00', min_players: 2, max_players: 4,  play_duration_minutes: 60,  tier: 'B', rating: 4.6 },
  // Tier C
  { id: 19, name: 'ريسك',             category: 'استراتيجية',        description: 'لعبة حربية استراتيجية تعتمد على السيطرة على المناطق والتخطيط للهجمات والدفاع.',          purchase_price: '38.00', rental_price_per_day: '4.00', min_players: 2, max_players: 6,  play_duration_minutes: 150, tier: 'C', rating: 4.7 },
  { id: 20, name: 'شطرنج',            category: 'كلاسيكيات',         description: 'لعبة شطرنج استراتيجية تعتمد على التخطيط والتكتيك ومحاولة تحقيق كش ملك.',               purchase_price: '22.00', rental_price_per_day: '3.00', min_players: 2, max_players: 2,  play_duration_minutes: 60,  tier: 'C', rating: 4.9 },
  { id: 21, name: 'تريفيال بيرسوت',  category: 'كلمات وثقافة عامة', description: 'لعبة معلومات عامة تتضمن أسئلة متنوعة في مجالات المعرفة المختلفة.',                      purchase_price: '32.00', rental_price_per_day: '4.00', min_players: 2, max_players: 6,  play_duration_minutes: 60,  tier: 'C', rating: 4.8 },
  { id: 22, name: 'الوباء',           category: 'تعاونية',           description: 'لعبة تعاونية يعمل فيها الفريق معاً لإيقاف انتشار الأوبئة وإنقاذ البشرية.',             purchase_price: '45.00', rental_price_per_day: '5.50', min_players: 2, max_players: 4,  play_duration_minutes: 60,  tier: 'C', rating: 4.9 },
  { id: 23, name: 'الجزيرة المحرمة',  category: 'تعاونية',           description: 'لعبة مغامرة تعاونية يسعى اللاعبون فيها للهروب من جزيرة تغرق.',                          purchase_price: '28.00', rental_price_per_day: '3.50', min_players: 2, max_players: 4,  play_duration_minutes: 45,  tier: 'C', rating: 4.8 },
  { id: 24, name: 'كود نيمز',         category: 'كلمات وثقافة عامة', description: 'لعبة كلمات جماعية تعتمد على إعطاء تلميحات لاكتشاف بطاقات الفريق وتجنب بطاقة القاتل.',  purchase_price: '26.00', rental_price_per_day: '3.00', min_players: 4, max_players: 10, play_duration_minutes: 30,  tier: 'C', rating: 4.8 },
]

const TIER_COLORS: Record<'A' | 'B' | 'C', string> = {
  A: '#F3BA5A',
  B: '#C27D93',
  C: '#4E498E',
}

/* ══════════════════════════════════════════
   بيانات الباقات
══════════════════════════════════════════ */
type PlanId = 'lamma' | 'sabra' | 'mohtarifin'
type TabId = 'b2c' | 'b2b'
/** count = أقصى عدد ممكن من هالفئة بالأسبوع (A وB حتى عدد ألعاب الأسبوع، C حتى max_c_games) */
interface TierAlloc { tier: 'A' | 'B' | 'C'; count: number }

interface Plan {
  id: PlanId
  nameAr: string; nameEn: string
  tagAr: string; tagEn: string
  priceAr: string; priceEn: string
  descAr: string; descEn: string
  tierLabel: string
  /** عدد ألعاب الأسبوع (games_per_week): مجموع كل الفئات */
  gamesPerWeek: number
  /** حد فئة C بالأسبوع (max_c_games). A وB بدون حد غير المجموع */
  maxC: number
  tiers: TierAlloc[]
  featuresAr: string[]; featuresEn: string[]
  highlight?: boolean
  highlightLabelAr?: string; highlightLabelEn?: string
}

const B2C_PLANS: Plan[] = [
  {
    id: 'lamma', nameAr: 'باقة اللمة', nameEn: 'Al-Lamma Plan',
    tagAr: 'الأكثر طلباً للعيلة', tagEn: 'Most popular for families',
    priceAr: '٦٥,٠٠٠', priceEn: '65,000',
    descAr: 'مثالية لسهرات نهاية الأسبوع الحقيقية مع العيلة أو كم رفيق.',
    descEn: 'Perfect for real weekend nights with family or a few friends.',
    tierLabel: 'حصتك الأسبوعية (٢ ألعاب):',
    gamesPerWeek: 2, maxC: 0,
    tiers: [{ tier: 'A', count: 2 }, { tier: 'B', count: 2 }, { tier: 'C', count: 0 }],
    featuresAr: ['لعبتين أسبوعياً من فئة A أو B', 'تبديل مجاني كل أسبوع', 'توصيل واستلام مجاني ضمن المدينة', 'تأمين شامل ضد ضياع القطع الصغيرة'],
    featuresEn: ['2 games a week from tier A or B', 'Free weekly swap', 'Free delivery & pickup within the city', 'Full coverage against lost small pieces'],
  },
  {
    id: 'sabra', nameAr: 'باقة السهرة', nameEn: 'Al-Sahra Plan',
    tagAr: 'أقوى قيمة وتنوع', tagEn: 'Best value & variety',
    priceAr: '٩٥,٠٠٠', priceEn: '95,000',
    descAr: 'خلي سهراتك مؤلفة من تشكيلة متنوعة تجمع التحدي، الذكاء، والضحك.',
    descEn: 'Build your nights around a mix of challenge, wit, and laughter.',
    tierLabel: 'حصتك الأسبوعية (٣ ألعاب):',
    gamesPerWeek: 3, maxC: 1,
    tiers: [{ tier: 'A', count: 3 }, { tier: 'B', count: 3 }, { tier: 'C', count: 1 }],
    featuresAr: ['٣ ألعاب أسبوعياً، منهن حتى ١ من فئة C', 'أولوية حجز الألعاب الجديدة والحصرية', 'توصيل واستلام مجاني بأي وقت تختاره', 'دعم فوري لشرح القوانين فيديو إذا احتجت'],
    featuresEn: ['3 games a week, up to 1 from tier C', 'Priority on new & exclusive titles', 'Free delivery & pickup any time', 'Instant video rule-explanation support'],
    highlight: true, highlightLabelAr: 'الأكثر اختياراً 🔥', highlightLabelEn: 'Most chosen 🔥',
  },
  {
    id: 'mohtarifin', nameAr: 'باقة المحترفين', nameEn: 'Pro Plan',
    tagAr: 'لعشاق التحدي الكبير', tagEn: 'For hardcore gamers',
    priceAr: '١٣٥,٠٠٠', priceEn: '135,000',
    descAr: 'للمجموعات الكبيرة وعشاق الألعاب الاستراتيجية والسهرات الطويلة.',
    descEn: 'For large groups, strategy lovers, and long game nights.',
    tierLabel: 'حصتك الأسبوعية (٥ ألعاب):',
    gamesPerWeek: 5, maxC: 1,
    tiers: [{ tier: 'A', count: 5 }, { tier: 'B', count: 5 }, { tier: 'C', count: 1 }],
    featuresAr: ['٥ ألعاب أسبوعياً، منهن حتى ١ من فئة C', 'إمكانية تمديد لعبة للأسبوع اللي بعده بسهولة', 'هدية إضافية (لعبة ورقية خفيفة) كل شهر', 'توصيل VIP مجاني وسريع'],
    featuresEn: ['5 games a week, up to 1 from tier C', 'Easy one-click extension to next week', 'Monthly bonus light card game gift', 'Fast free VIP delivery'],
  },
]


/* ══════════════════════════════════════════
   الصفحة الرئيسية
══════════════════════════════════════════ */

/**
 * يحوّل باقة حقيقية من السيرفر لشكل Plan المستعمل بالواجهة.
 * القاعدة (متل السيرفر): المجموع حتى games_per_week، وفئة C بس عليها حد (max_c_games).
 * A وB مفتوحين: فيك تاخد كل الألعاب من وحدة منهن.
 */
function packageToPlan(pkg: Package): Plan {
  const total = pkg.games_per_week
  const c = Math.min(pkg.max_c_games, total)

  const price = Number(pkg.monthly_price).toLocaleString('en-US')

  return {
    id: pkg.name as PlanId,
    nameAr: pkg.name,
    nameEn: pkg.name,
    tagAr: `${pkg.games_per_week} ألعاب أسبوعياً`,
    tagEn: `${pkg.games_per_week} games per week`,
    priceAr: price,
    priceEn: price,
    descAr: `${pkg.games_per_week} ألعاب من اختيارك تصلك كل أسبوع لمدة شهر (4 توصيلات).`,
    descEn: `${pkg.games_per_week} games of your choice delivered every week for a full month (4 deliveries).`,
    tierLabel: `حصتك الأسبوعية (${pkg.games_per_week} ${pkg.games_per_week === 1 ? 'لعبة' : 'ألعاب'}):`,
    gamesPerWeek: total,
    maxC: c,
    tiers: [
      { tier: 'A' as const, count: total },
      { tier: 'B' as const, count: total },
      { tier: 'C' as const, count: c },
    ],
    featuresAr: [
      c > 0
        ? `${total} ${total === 1 ? 'لعبة' : 'ألعاب'} أسبوعياً، منهن حتى ${c} من فئة C`
        : `${total} ${total === 1 ? 'لعبة' : 'ألعاب'} أسبوعياً من فئة A أو B`,
      'تبديل مجاني كل أسبوع قبل التوصيل بـ 24 ساعة',
      'توصيل واستلام مجاني',
      'دفع عند التوصيل',
    ],
    featuresEn: [
      c > 0
        ? `${total} game${total === 1 ? '' : 's'} a week, up to ${c} from tier C`
        : `${total} game${total === 1 ? '' : 's'} a week from tier A or B`,
      'Free weekly swap up to 24h before delivery',
      'Free delivery & pickup',
      'Cash on delivery',
    ],
  }
}
export default function Subscriptions() {
  const { t } = usePreferences()
  usePageMeta(
    t('اشتراكات كرت ونرد', 'Kart W Nard Subscriptions'),
    t('اشترك بباقة أسبوعية وتلاقي ألعاب جديدة عند بابك كل أسبوع.', 'Subscribe to a weekly plan and find new games at your door every week.'),
  )

  /* ?tab=b2b بيفتح تبويب المقاهي (مثلاً بعد ما يسجّل صاحب المقهى دخول) */
  const [tab, setTab] = useState<TabId>(() =>
    new URLSearchParams(window.location.search).get('tab') === 'b2b' ? 'b2b' : 'b2c')
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)

  /* باقات B2C الحقيقية من السيرفر */
  const b2cPackages = useAsync((signal) => packagesApi.list('B2C', signal), [])
  const b2cPlans = (b2cPackages.data ?? []).map(packageToPlan)

  /* B2C_PLANS الثابتة تُستعمل كـ fallback لحين تحميل السيرفر */
  const plans = b2cPlans.length > 0 ? b2cPlans : (b2cPackages.loading ? [] : B2C_PLANS)

  useScrollTop(selectedPlan)

  if (selectedPlan) {
    return <SubscriptionWizard plan={selectedPlan} onBack={() => setSelectedPlan(null)} />
  }

  return (
    <div className="subs-page">
      <div className="subs-header">
        <p className="subs-eyebrow"><Sparkle size={13} weight="fill" /> {t('اشتراك واحد… وكل أسبوع جو جديد!', 'One subscription… a new vibe every week!')}</p>
        <h1 className="subs-title">{t('اشتراكات كرت ونرد', 'Kart W Nard Subscriptions')}</h1>
        <p className="subs-subtitle">{t('سواء كنت عم تدور على متعة أسبوعية لعيلتك وأصحابك، أو بدك ترفع مستوى مقهاك بمكتبة ألعاب متجددة.', 'Whether you want weekly fun for family and friends, or want to level up your café with a fresh game library.')}</p>
        <div className="subs-tabs">
          <button className={`subs-tab${tab === 'b2b' ? ' active' : ''}`} onClick={() => setTab('b2b')}>☕ {t('اشتراكات المقاهي (B2B)', 'Cafés (B2B)')}</button>
          <button className={`subs-tab${tab === 'b2c' ? ' active' : ''}`} onClick={() => setTab('b2c')}>👨‍👩‍👧 {t('اشتراكات الأفراد (B2C)', 'Individual (B2C)')}</button>
        </div>
      </div>

      {tab === 'b2b' ? (
        <B2BSection />
      ) : b2cPackages.loading && !b2cPackages.data ? (
        /* سكيلتون بسيط ريثما بتيجي الباقات */
        <div className="subs-plans">
          {[1, 2, 3].map((i) => (
            <div key={i} className="subs-plan" style={{ opacity: 0.4, pointerEvents: 'none', minHeight: 300 }} />
          ))}
        </div>
      ) : (
        <div className="subs-plans">
          {plans.map((plan: any) => (
            <PlanCard key={plan.id} plan={plan} onSelect={() => setSelectedPlan(plan)} />
          ))}
        </div>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════
   قسم المقاهي B2B — باقتين (Pro وMax) + نموذج طلب، حسب تصميم «اشتراكات المقاهي» (3 كانون الأول)
   الربط مع الباك إند:
   - الباقات: GET /packages?kind=B2B (بالاسم pro / max). إذا لسا ما في باقات بالسيرفر منعرض أرقام التصميم.
   - ما عندك مقهى: POST /cafe-applications (الباقة والمسؤول والطاولات ويوم التبديل بتنضاف للوصف).
   - عندك طلب قيد المراجعة: منعرض حالته بدل النموذج (الباك بيرفض طلب تاني).
   - مقهاك مقبول: POST /cafes/me/subscription بالباقة المختارة.
══════════════════════════════════════════ */

type CafePlanId = 'pro' | 'max'

interface CafePlan {
  id: CafePlanId
  label: string
  games: number
  price: number
  icons: string
  tagAr: string
  tagEn: string
  descAr: string
  descEn: string
  featuresAr: string[]
  featuresEn: string[]
  tiers: { tier: 'A' | 'B' | 'C'; count: string }[]
  summaryAr: string
  summaryEn: string
}

const CAFE_PLANS: CafePlan[] = [
  {
    id: 'pro', label: 'Pro', games: 5, price: 450000, icons: '☕🎲',
    tagAr: 'شريك دائم · للمقاهي والكافيهات', tagEn: 'Ongoing partner · cafés and coffee shops',
    descAr: 'لمقهى بدو يجرّب ركن ألعاب متجدد يجذب الزبائن ويطوّل قعدتهم بدون أي تعقيد.',
    descEn: 'For a café that wants to try a fresh games corner that draws customers and keeps them longer, with no hassle.',
    featuresAr: [
      '5 ألعاب متنوعة أسبوعياً (3 من فئة A أو B + 2 من فئة C)',
      'بطاقات شرح مبسطة (Rule Cards) لكل طاولة + بطاقة «لعبة الأسبوع»',
      'جلسة تعريف 15 دقيقة للموظفين على شرح الألعاب للزبائن',
      'تقرير شهري بالألعاب الأكثر لعباً والمقهى نقطة استلام وإرجاع لزبائن كرت ونرد',
    ],
    featuresEn: [
      '5 varied games a week (3 from tier A or B + 2 from tier C)',
      'Simple rule cards for every table + a “game of the week” card',
      'A 15-minute session showing your staff how to explain the games',
      'A monthly report of the most-played games; your café becomes a Kart W Nard pickup and return point',
    ],
    tiers: [{ tier: 'A', count: '1-2' }, { tier: 'B', count: '1-2' }, { tier: 'C', count: '2' }],
    summaryAr: '5 ألعاب أسبوعياً (3 من فئة A أو B + 2 من فئة C) + بطاقات شرح لكل طاولة + جلسة تعريف للموظفين',
    summaryEn: '5 games a week (3 from tier A or B + 2 from tier C) + rule cards for every table + a staff session',
  },
  {
    id: 'max', label: 'Max', games: 9, price: 750000, icons: '👑🎲',
    tagAr: 'شريك كامل · للمقاهي والأندية', tagEn: 'Full partner · cafés and clubs',
    descAr: 'لمقهى صارت الألعاب جزء أساسي من هويته وبدو مكتبة شاملة مع سهرات تفاعلية بإدارة فريقنا.',
    descEn: 'For a café where games are part of its identity: a full library plus game nights run by our team.',
    featuresAr: [
      '9 ألعاب متنوعة أسبوعياً من كل الفئات (A · B · C)',
      'جميع مزايا باقة Pro (Rule Cards + لعبة الأسبوع + تدريب الموظفين + التقرير ونقطة الاستلام)',
      'سهرة ألعاب شهرية بإدارة Game Master من كرت ونرد',
      'استبدال فوري لأي قطعة ناقصة + ظهور كشريك كامل على منصاتنا وأولوية بالترتيب',
    ],
    featuresEn: [
      '9 varied games a week from every tier (A · B · C)',
      'Everything in Pro (rule cards + game of the week + staff session + report and pickup point)',
      'A monthly game night run by a Kart W Nard Game Master',
      'Instant replacement of any missing piece + featured as a full partner on our channels, with priority ranking',
    ],
    tiers: [{ tier: 'A', count: '3' }, { tier: 'B', count: '3' }, { tier: 'C', count: '3' }],
    summaryAr: '9 ألعاب أسبوعياً من كل الفئات (A·B·C) + سهرة Game Master + استبدال فوري لأي قطعة ناقصة',
    summaryEn: '9 games a week from every tier (A·B·C) + a Game Master night + instant replacement of missing pieces',
  },
]

const SWAP_DAYS = [
  { value: 'sat', ar: 'السبت', en: 'Saturday' },
  { value: 'sun', ar: 'الأحد', en: 'Sunday' },
  { value: 'mon', ar: 'الاثنين', en: 'Monday' },
  { value: 'tue', ar: 'الثلاثاء', en: 'Tuesday' },
  { value: 'wed', ar: 'الأربعاء', en: 'Wednesday' },
  { value: 'thu', ar: 'الخميس (قبل الويكند)', en: 'Thursday (before the weekend)' },
  { value: 'fri', ar: 'الجمعة', en: 'Friday' },
]

const CITIES_AR = ['دمشق', 'حلب', 'حمص', 'حماة', 'اللاذقية', 'طرطوس', 'دير الزور', 'الرقة', 'درعا', 'السويداء', 'القنيطرة', 'إدلب', 'أخرى']
const CITIES_EN = ['Damascus', 'Aleppo', 'Homs', 'Hama', 'Latakia', 'Tartus', 'Deir ez-Zor', 'Raqqa', "Dar'a", 'As-Suwayda', 'Quneitra', 'Idlib', 'Other']

interface CafeFormData {
  cafeName: string
  ownerName: string
  phone: string
  city: string
  address: string
  tableCount: string
  swapDay: string
  notes: string
}

/* الـ API بيرجع القوائم كمصفوفة أو {items} */
function asList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  return ((value as { items?: T[] } | null)?.items) ?? []
}

const fmtPrice = (n: number) => n.toLocaleString('en-US')

/* إذا عبّى الزائر النموذج وهو مو مسجّل، منحفظه لحتى يرجع من تسجيل الدخول ويلاقيه */
const CAFE_DRAFT_KEY = 'kn_cafe_request_draft'

function readCafeDraft(): { planId: CafePlanId; form: CafeFormData } | null {
  try {
    const raw = sessionStorage.getItem(CAFE_DRAFT_KEY)
    if (!raw) return null
    sessionStorage.removeItem(CAFE_DRAFT_KEY)
    const draft = JSON.parse(raw)
    if ((draft?.planId === 'pro' || draft?.planId === 'max') && draft.form) return draft
  } catch {
    /* مسودة تالفة: منبلش من الصفر */
  }
  return null
}

function B2BSection() {
  const { t, language } = usePreferences()
  const { notify } = useToast()
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const en = language === 'en'

  const [draft] = useState(readCafeDraft)

  /* التصميم بيبدأ على Max مختارة */
  const [planId, setPlanId] = useState<CafePlanId>(draft?.planId ?? 'max')
  const plan = CAFE_PLANS.find((p) => p.id === planId)!

  /* باقات المقاهي الحقيقية من السيرفر، إذا موجودة */
  const b2bPackages = useAsync((signal) => packagesApi.list('B2B', signal), [])
  const serverPkg = (id: CafePlanId) =>
    asList<Package>(b2bPackages.data).find((p) => p.name.trim().toLowerCase() === id)
  const priceOf = (p: CafePlan) => {
    const pkg = serverPkg(p.id)
    return pkg ? Number(pkg.monthly_price) : p.price
  }
  const gamesOf = (p: CafePlan) => serverPkg(p.id)?.games_per_week ?? p.games

  /* طلبات مقهاي: بتحدد إذا منقدّم طلب مقهى، أو منستنى المراجعة، أو منطلب الباقة مباشرة */
  const myApps = useAsync(
    (signal) => (user && !isAdmin ? cafeApplicationsApi.listMine(signal) : Promise.resolve([])),
    [user?.id, isAdmin],
  )
  const apps = asList<CafeApplication>(myApps.data)
  const approved = apps.find((a) => a.status === 'APPROVED')
  const pending = apps.find((a) => a.status === 'PENDING')

  const cities = en ? CITIES_EN : CITIES_AR
  const [form, setForm] = useState<CafeFormData>(() => draft?.form ?? {
    cafeName: '',
    ownerName: '',
    phone: '',
    city: cities[0],
    address: '',
    tableCount: '',
    swapDay: 'thu',
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState<null | 'application' | 'subscription'>(null)

  const isValid = !!(
    form.cafeName.trim() && form.ownerName.trim() && form.phone.trim() &&
    form.city && form.address.trim() && form.tableCount && form.swapDay
  )

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  function scrollToForm() {
    document.getElementById('cafe-request')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /* راجع من تسجيل الدخول ومعه مسودة: منوديه عالنموذج مباشرة */
  useEffect(() => {
    if (!draft) return
    const id = window.setTimeout(() => {
      document.getElementById('cafe-request')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
    return () => window.clearTimeout(id)
  }, [draft])

  const undo = useUndoSend()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!user) {
      try {
        sessionStorage.setItem(CAFE_DRAFT_KEY, JSON.stringify({ planId, form }))
      } catch {
        /* التخزين مقفول: بيرجع يعبّيه */
      }
      notify(t('سجّل دخول أولاً، وبترجع لهون وطلبك محفوظ.', 'Log in first; you’ll come back here with your request kept.'))
      navigate(`/login?next=${encodeURIComponent('/subscriptions?tab=b2b#cafe-request')}`)
      return
    }
    if (isAdmin) {
      notify(t('حسابات الإدارة ما بتقدم طلبات.', "Admin accounts can't send requests."))
      return
    }

    undo.start(() => void (async () => {
    setSubmitting(true)
    try {
      if (approved) {
        const pkg = serverPkg(plan.id)
        if (!pkg) {
          notify(
            t('باقات المقاهي لسا مو مضافة بالنظام. تواصل معنا ومنفعّلها إلك.', "Café plans aren't set up yet. Contact us and we'll activate yours."),
            'error',
          )
          return
        }
        await subscriptionsApi.createForCafe(pkg.id)
        setDone('subscription')
        notify(t(`وصل طلب اشتراك باقة ${plan.label}!`, `Your ${plan.label} request was sent!`), 'success')
        return
      }

      if (!isValid) return
      const swap = SWAP_DAYS.find((d) => d.value === form.swapDay)
      /* الحقول اللي ما إلها مكان بطلب المقهى بتنضاف للوصف، لتشوفها الإدارة وقت المراجعة */
      const description = [
        t(`الباقة المطلوبة: ${plan.label} (${gamesOf(plan)} ألعاب/أسبوع، ${fmtPrice(priceOf(plan))} ل.س/شهر)`,
          `Requested plan: ${plan.label} (${gamesOf(plan)} games/week, ${fmtPrice(priceOf(plan))} SYP/month)`),
        t(`المسؤول: ${form.ownerName.trim()}`, `Person in charge: ${form.ownerName.trim()}`),
        t(`عدد الطاولات: ${form.tableCount}`, `Tables: ${form.tableCount}`),
        swap && t(`يوم التبديل: ${swap.ar}`, `Swap day: ${swap.en}`),
        form.notes.trim() && t(`ملاحظات: ${form.notes.trim()}`, `Notes: ${form.notes.trim()}`),
      ].filter(Boolean).join(' — ')

      await cafeApplicationsApi.submit({
        name: form.cafeName.trim(),
        description,
        opens_at: '09:00',
        closes_at: '23:00',
        address: `${form.city}، ${form.address.trim()}`,
        phone: form.phone.trim(),
      })
      setDone('application')
      myApps.reload()
      notify(
        t('وصل طلبك! سيتواصل معك فريقنا خلال 24 ساعة.', 'Your request was sent! Our team will contact you within 24 hours.'),
        'success',
      )
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
    })())
  }

  const sendLabel = submitting
    ? t('جارٍ الإرسال...', 'Sending...')
    : t(`إرسال طلب الاشتراك بباقة ${plan.label}`, `Send the ${plan.label} request`)
  const note = t(
    'سيتواصل معك فريقنا خلال 24 ساعة لتأكيد الاشتراك وتحديد ألعاب أول أسبوع.',
    'Our team will contact you within 24 hours to confirm the subscription and pick the first week’s games.',
  )

  return (
    <div className="b2b-section">
      {undo.dialog}
      {/* ── الباقتين ── */}
      <div className="b2b-plans">
        {CAFE_PLANS.map((p) => {
          const selected = p.id === planId
          const features = en ? p.featuresEn : p.featuresAr
          return (
            <article
              key={p.id}
              className={`b2b-plan-row${selected ? ' is-selected' : ''}`}
              onClick={() => setPlanId(p.id)}
            >
              <div className="b2b-plan-right">
                <div className="b2b-plan-top">
                  <span className="b2b-plan-tag">{t(p.tagAr, p.tagEn)}</span>
                  {selected ? (
                    <span className="b2b-chip b2b-chip--gold">✓ {t('الباقة المختارة حالياً', 'Currently selected')}</span>
                  ) : (
                    <button type="button" className="b2b-chip" onClick={(e) => { e.stopPropagation(); setPlanId(p.id) }}>
                      {t(`اضغط لاختيار باقة ${p.label}`, `Tap to choose ${p.label}`)}
                    </button>
                  )}
                </div>
                <h2 className="b2b-plan-name">
                  {t(`باقة ${p.label} (${gamesOf(p)} ألعاب بالأسبوع)`, `${p.label} plan (${gamesOf(p)} games a week)`)}
                </h2>
                <p className="b2b-plan-desc">{t(p.descAr, p.descEn)}</p>
                <ul className="b2b-plan-features">
                  {features.map((f, i) => (
                    <li key={i}>
                      <Star size={14} weight="fill" className="b2b-star" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="b2b-plan-left">
                <div className="b2b-plan-icons" aria-hidden="true" dir="ltr">{p.icons}</div>
                <div className="b2b-plan-price-wrap">
                  <span className="b2b-plan-price">{fmtPrice(priceOf(p))}</span>
                  <span className="b2b-plan-currency"> {t('ل.س', 'SYP')}</span>
                </div>
                <div className="b2b-plan-period">{t('شهرياً (تبديل أسبوعي)', 'Monthly (weekly swap)')}</div>
                <div className="b2b-plan-tiers-row">
                  {p.tiers.map((x) => (
                    <span key={x.tier} className="b2b-tier-chip">{t('فئة', 'Tier')} {x.tier}: {x.count}</span>
                  ))}
                </div>
                <button
                  type="button"
                  className={`b2b-plan-cta${selected ? ' is-selected' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (selected) scrollToForm()
                    else setPlanId(p.id)
                  }}
                >
                  {selected ? (
                    <>✓ {t(`تعبئة طلب باقة ${p.label} بالأسفل`, `Fill in the ${p.label} request below`)}</>
                  ) : (
                    <>
                      {t(`اختيار باقة ${p.label}`, `Choose ${p.label}`)}
                      {en ? <ArrowRight size={14} weight="bold" /> : <ArrowLeft size={14} weight="bold" />}
                    </>
                  )}
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {/* ── نموذج الطلب ── */}
      <section className="b2b-form-panel" id="cafe-request" aria-labelledby="cafe-request-title">
        <div className="b2b-form-head">
          <div className="b2b-form-head-text">
            <div className="b2b-form-chosen">
              <span className="b2b-chip b2b-chip--gold">
                {t(`الباقة المختارة: ${plan.label} (${gamesOf(plan)} ألعاب/أسبوع)`, `Chosen plan: ${plan.label} (${gamesOf(plan)} games/week)`)}
              </span>
              <span className="b2b-form-price">{fmtPrice(priceOf(plan))} {t('ل.س / شهر', 'SYP / month')}</span>
            </div>
            <h2 id="cafe-request-title" className="b2b-form-title">
              {t(`نموذج تعبئة طلب اشتراك مقهى — باقة ${plan.label}`, `Café subscription request — ${plan.label} plan`)}
            </h2>
          </div>
          <div className="b2b-plan-toggle" role="radiogroup" aria-label={t('الباقة', 'Plan')}>
            {[...CAFE_PLANS].reverse().map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={p.id === planId}
                onClick={() => setPlanId(p.id)}
              >
                {p.label} ({gamesOf(p)} {t('ألعاب/أسبوع', 'games/week')})
              </button>
            ))}
          </div>
        </div>

        <p className="b2b-form-summary">
          <span>
            {t(`تشمل باقة ${plan.label} (${fmtPrice(priceOf(plan))} ل.س/شهر): ${plan.summaryAr}.`,
              `The ${plan.label} plan (${fmtPrice(priceOf(plan))} SYP/month) includes: ${plan.summaryEn}.`)}
          </span>
          <b>{t('أول خطوة: أسبوع تجربة قبل أي اتفاق', 'First step: a trial week before any agreement')}</b>
        </p>

        {done ? (
          <div className="b2b-form-success">
            <span className="b2b-form-success-icon">✅</span>
            {done === 'subscription' ? (
              <>
                <h3>{t(`وصل طلب اشتراك باقة ${plan.label}!`, `Your ${plan.label} request was sent!`)}</h3>
                <p>{t('الإدارة بتراجع الطلب وبتتواصل معك لتفعيله وتحديد ألعاب أول أسبوع.', 'The team reviews the request and contacts you to activate it and pick the first week’s games.')}</p>
              </>
            ) : (
              <>
                <h3>{t('وصل طلب مقهاك!', 'Your café request was sent!')}</h3>
                <p>
                  {note}{' '}
                  {t(`بعد الموافقة على المقهى بترجع لهون وبتأكد طلب باقة ${plan.label} بضغطة.`,
                    `Once your café is approved, come back here to confirm the ${plan.label} plan in one tap.`)}
                </p>
              </>
            )}
          </div>
        ) : pending && !approved ? (
          <div className="b2b-form-success">
            <span className="b2b-form-success-icon">⏳</span>
            <h3>{t(`طلب مقهى «${pending.name}» قيد المراجعة`, `Your café “${pending.name}” is under review`)}</h3>
            <p>{t('سيتواصل معك فريقنا خلال 24 ساعة. بعد الموافقة بترجع لهون وبتأكد طلب الباقة بضغطة.',
              'Our team will contact you within 24 hours. Once approved, come back here to confirm your plan in one tap.')}</p>
          </div>
        ) : approved ? (
          <form className="b2b-form" onSubmit={handleSubmit}>
            <p className="b2b-form-approved">
              ✅ {t(`مقهاك «${approved.name}» مسجّل عنا. اختار الباقة وابعت طلب الاشتراك.`,
                `Your café “${approved.name}” is registered. Choose a plan and send the request.`)}
            </p>
            <div className="b2b-form-foot">
              <p className="b2b-form-note">{note}</p>
              <button type="submit" className="b2b-submit-btn" disabled={submitting}>{sendLabel} 📩</button>
            </div>
          </form>
        ) : (
          <form className="b2b-form" onSubmit={handleSubmit}>
            <div className="b2b-form-row b2b-form-row--people">
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-name">{t('اسم المقهى أو النادي *', 'Café or club name *')}</label>
                <input
                  id="cafe-name" name="cafeName" value={form.cafeName} onChange={handleChange}
                  className="b2b-input" required
                  placeholder={t('مثال: مقهى الياسمين', 'e.g. Jasmine Café')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-owner">{t('اسم الشخص المسؤول *', 'Person in charge *')}</label>
                <input
                  id="cafe-owner" name="ownerName" value={form.ownerName} onChange={handleChange}
                  className="b2b-input" required
                  placeholder={t('الاسم الكامل', 'Full name')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-phone">{t('رقم الموبايل / واتساب *', 'Mobile / WhatsApp *')}</label>
                <input
                  id="cafe-phone" name="phone" value={form.phone} onChange={handleChange}
                  className="b2b-input" required type="tel" inputMode="tel" dir="ltr"
                  placeholder="09XXXXXXXX"
                />
              </div>
            </div>

            <div className="b2b-form-row b2b-form-row--place">
              <div className="b2b-field">
                <label className="b2b-label">{t('المدينة *', 'City *')}</label>
                <CustomSelect
                  placeholder={t('اختر المدينة', 'Select city')}
                  value={form.city}
                  options={cities.map((c) => ({ label: c, value: c }))}
                  onChange={(v) => setForm((prev) => ({ ...prev, city: v }))}
                  ariaLabel={t('المدينة', 'City')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-address">{t('المنطقة / العنوان التفصيلي *', 'Area / full address *')}</label>
                <input
                  id="cafe-address" name="address" value={form.address} onChange={handleChange}
                  className="b2b-input" required
                  placeholder={t('الحي، الشارع، أقرب معلم', 'Neighbourhood, street, nearest landmark')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-tables">{t('عدد الطاولات التقريبي *', 'Approx. number of tables *')}</label>
                <input
                  id="cafe-tables" name="tableCount" value={form.tableCount} onChange={handleChange}
                  className="b2b-input" required type="number" inputMode="numeric" min="1" max="200"
                  placeholder="16"
                />
              </div>
            </div>

            <div className="b2b-form-row b2b-form-row--extra">
              <div className="b2b-field">
                <label className="b2b-label">{t('يوم التبديل الأسبوعي المفضل *', 'Preferred weekly swap day *')}</label>
                <CustomSelect
                  placeholder={t('اختر اليوم', 'Select a day')}
                  value={form.swapDay}
                  options={SWAP_DAYS.map((d) => ({ label: en ? d.en : d.ar, value: d.value }))}
                  onChange={(v) => setForm((prev) => ({ ...prev, swapDay: v }))}
                  ariaLabel={t('يوم التبديل الأسبوعي المفضل', 'Preferred weekly swap day')}
                />
              </div>
              <div className="b2b-field">
                <label className="b2b-label" htmlFor="cafe-notes">{t('ملاحظات إضافية (اختياري)', 'Extra notes (optional)')}</label>
                <input
                  id="cafe-notes" name="notes" value={form.notes} onChange={handleChange}
                  className="b2b-input"
                  placeholder={t('مثال: حابين ننسق موعد سهرة Game Master الافتتاحية', 'e.g. we’d like to plan the opening Game Master night')}
                />
              </div>
            </div>

            <div className="b2b-form-foot">
              <p className="b2b-form-note">{note}</p>
              <button type="submit" className="b2b-submit-btn" disabled={submitting}>{sendLabel} 📩</button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}


function PlanCard({ plan, onSelect }: { plan: Plan; onSelect: () => void }) {
  const { t, language } = usePreferences()
  const features = language === 'en' ? plan.featuresEn : plan.featuresAr

  return (
    <div className={`subs-plan${plan.highlight ? ' highlight' : ''}`}>
      {plan.highlight && <div className="subs-plan-badge">{t(plan.highlightLabelAr!, plan.highlightLabelEn!)}</div>}
      <p className="subs-plan-tag">{t(plan.tagAr, plan.tagEn)}</p>
      <h2 className="subs-plan-name">{t(plan.nameAr, plan.nameEn)}</h2>
      <p className="subs-plan-price">
        <span className="subs-plan-amount">{plan.priceAr}</span>
        <span className="subs-plan-currency"> ل.س</span>
        <span className="subs-plan-period">/ {t('شهرياً', 'month')}</span>
      </p>
      <p className="subs-plan-desc">{t(plan.descAr, plan.descEn)}</p>
      <div className="subs-plan-tiers">
        <span className="subs-plan-tiers-label">{plan.tierLabel}</span>
        <div className="subs-plan-tiers-grid">
          {(['A', 'B', 'C'] as const).map((tier) => {
            const alloc = plan.tiers.find((x) => x.tier === tier)
            return (
              <div key={tier} className="subs-tier-item">
                <span className="subs-tier-badge" style={{ background: TIER_COLORS[tier] }}>{t('فئة', 'Tier')} {tier}</span>
                <span className="subs-tier-count">{t(`حتى ${alloc?.count ?? 0}`, `up to ${alloc?.count ?? 0}`)}</span>
              </div>
            )
          })}
        </div>
      </div>
      <ul className="subs-plan-features">
        {features.map((f, i) => (
          <li key={i}><CheckCircle size={15} weight="fill" className="subs-check" />{f}</li>
        ))}
      </ul>
      <button className="subs-plan-btn" onClick={onSelect}>
        {plan.highlight ? t('الباقة المختارة حالياً ✓', 'Currently selected ✓') : <>{t('اختار هالباقة', 'Choose this plan')} <ArrowLeft size={14} className="dir-flip" /></>}
      </button>
    </div>
  )
}

/* ══════════════════════════════════════════
   Wizard
══════════════════════════════════════════ */
type WizardStep = 1 | 2 | 3 | 4

function SubscriptionWizard({ plan, onBack }: { plan: Plan; onBack: () => void }) {
  const { t } = usePreferences()
  const [step, setStep] = useState<WizardStep>(2)
  const [selectedGames, setSelectedGames] = useState<Record<'A' | 'B' | 'C', number[]>>({ A: [], B: [], C: [] })
  const [deliveryDate, setDeliveryDate] = useState('')
  const today = new Date().toISOString().split('T')[0]

  /* كتالوج الألعاب الحقيقي من السيرفر — يلزم تسجيل دخول */
  const catalogAsync = useAsync((signal) => subscriptionsApi.catalog(signal), [])
  /* الكتالوج: { A: [...], B: [...], C: [...] } — نرجع للثابت كـ fallback */
  const catalog = catalogAsync.data ?? null

  const totalSelected = Object.values(selectedGames).flat().length
  const totalRequired = plan.gamesPerWeek

  useScrollTop(step)

  const stepLabels = [
    t('1. اختيار الباقة', '1. Choose plan'),
    t('2. اختيار الألعاب', '2. Choose games'),
    t('3. موعد التوصيل', '3. Delivery date'),
    t('4. التأكيد', '4. Confirm'),
  ]

  return (
    <div className="subs-wizard-page">
      <div className="subs-wizard-header">
        <div className="subs-wizard-title-wrap">
          <span className="subs-wizard-eyebrow">{t('تخصيص اشتراكك', 'Customize your subscription')}</span>
          <h1 className="subs-wizard-title">{t(`جهّز صندوقك لـ "${plan.nameAr}"`, `Set up your "${plan.nameEn}" box`)}</h1>
        </div>
        <div className="subs-wizard-steps">
          {stepLabels.map((label, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span className="subs-wizard-step-sep">←</span>}
              <span
                className={`subs-wizard-step${step === i + 1 ? ' active' : step > i + 1 ? ' done' : ''}${i === 0 ? ' plan-step' : ''}`}
                onClick={() => i === 0 && onBack()}
                style={i === 0 ? { cursor: 'pointer' } : {}}
              >
                {label}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {step === 2 && (
        <StepGames
          plan={plan}
          selectedGames={selectedGames}
          catalog={catalog}
          catalogLoading={catalogAsync.loading}
          onToggle={(tier, id) => {
            setSelectedGames((prev) => {
              const current = prev[tier]
              if (current.includes(id)) return { ...prev, [tier]: current.filter((x) => x !== id) }
              /* المجموع حتى games_per_week، وفئة C بس عليها حد (max_c_games) */
              if (Object.values(prev).flat().length >= plan.gamesPerWeek) return prev
              if (tier === 'C' && current.length >= plan.maxC) return prev
              return { ...prev, [tier]: [...current, id] }
            })
          }}
          onNext={() => setStep(3)}
          onBack={onBack}
        />
      )}
      {step === 3 && (
        <StepDelivery deliveryDate={deliveryDate} setDeliveryDate={setDeliveryDate} today={today}
          onNext={() => setStep(4)} onBack={() => setStep(2)} />
      )}
      {step === 4 && (
        <StepConfirm plan={plan} selectedGames={selectedGames} totalSelected={totalSelected}
          totalRequired={totalRequired} deliveryDate={deliveryDate} catalog={catalog} onBack={() => setStep(3)} />
      )}
    </div>
  )
}

/* ── خطوة ١: اختيار الألعاب ── */
function StepGames({
  plan, selectedGames, catalog, catalogLoading, onToggle, onNext, onBack,
}: {
  plan: Plan
  selectedGames: Record<'A' | 'B' | 'C', number[]>
  catalog: import('../../lib/types').SubscriptionCatalog | null
  catalogLoading: boolean
  onToggle: (tier: 'A' | 'B' | 'C', id: number) => void
  onNext: () => void
  onBack: () => void
}) {
  const { t } = usePreferences()
  const totalSelected = Object.values(selectedGames).flat().length
  const totalRequired = plan.gamesPerWeek
  /* فئة C بتختفي إذا الباقة ما فيها ولا لعبة C */
  const tiers = (['A', 'B', 'C'] as const).filter((tier) => tier !== 'C' || plan.maxC > 0)
  const weekFull = totalSelected >= totalRequired

  return (
    <div className="subs-step1">
      {/* شريط الفئات */}
      <div className="subs-tier-bar">
        {(['A', 'B', 'C'] as const).map((tier) => {
          const chosen = selectedGames[tier].length
          return (
            <div key={tier} className="subs-tier-bar-item">
              <span className="subs-tier-badge" >{t('الفئة', 'Tier')} {tier}:</span>
              <span className="subs-tier-bar-count">
                {tier === 'C'
                  ? t(`مختارة ${chosen} / ${plan.maxC}`, `${chosen} / ${plan.maxC} chosen`)
                  : t(`مختارة ${chosen}`, `${chosen} chosen`)}
              </span>
            </div>
          )
        })}
      </div>
      <p className="subs-loading-note" style={{ textAlign: 'center' }}>
        <Info size={14} />{' '}
        {plan.maxC > 0
          ? t(`اختار ${totalRequired} ${totalRequired === 1 ? 'لعبة' : 'ألعاب'} من أي فئة، ومنهن حتى ${plan.maxC} من فئة C.`, `Pick ${totalRequired} game${totalRequired === 1 ? '' : 's'} from any tier, with up to ${plan.maxC} from tier C.`)
          : t(`اختار ${totalRequired} ${totalRequired === 1 ? 'لعبة' : 'ألعاب'} من فئة A أو B، كيف ما بدك.`, `Pick ${totalRequired} game${totalRequired === 1 ? '' : 's'} from tier A or B, any mix you like.`)}
      </p>

      {catalogLoading && !catalog && (
        <p className="subs-loading-note" style={{ textAlign: 'center', padding: '2rem 0' }}>
          <Info size={14} /> {t('جارٍ تحميل الألعاب…', 'Loading games…')}
        </p>
      )}

      {/* الكتالوج بدو تسجيل دخول (401 للزائر): منطلب الدخول بدل ما نعرض ألعاب وهمية */}
      {!catalogLoading && !catalog && (
        <p className="subs-loading-note" style={{ textAlign: 'center', padding: '2rem 0' }}>
          <Info size={14} />{' '}
          {t('سجّل دخول لتشوف الألعاب المتاحة لاشتراكك وتختار منها.', 'Log in to see the games available for your subscription.')}{' '}
          <Link to="/login?next=/subscriptions">{t('تسجيل الدخول', 'Log in')}</Link>
        </p>
      )}

      {/* قسم كل فئة */}
      {tiers.map((tier) => {
        /* الألعاب الحقيقية بس؛ بلا كتالوج ما منعرض شي */
        const games: import('../../lib/types').SubscriptionCatalogGame[] = catalog ? catalog[tier] : []
        const chosen = selectedGames[tier].length
        return (
          <div key={tier} className="subs-tier-section">
            <div className="subs-tier-section-header">
              <h3 className="subs-tier-section-title">
                <span className="subs-tier-badge" style={{ background: TIER_COLORS[tier] }}>{t('الفئة', 'Tier')} {tier}</span>
                {t(`ألعاب الفئة ${tier}`, `Tier ${tier} games`)}
              </h3>
              <span className="subs-tier-section-count">{t(`المتاح: ${games.length}`, `Available: ${games.length}`)}</span>
            </div>
            <div className="subs-games-grid">
              {games.map((game) => {
                const isSelected = selectedGames[tier].includes(game.id)
                const isFull = !isSelected && (weekFull || (tier === 'C' && chosen >= plan.maxC))
                /* نبني StaticGame-compatible object من كلا النوعين */
                const card: StaticGame = 'subscription_tier' in game
                  ? {
                      id: game.id,
                      name: game.name,
                      category: game.subscription_tier,
                      description: '',
                      purchase_price: '0',
                      rental_price_per_day: game.rental_price_per_day,
                      min_players: game.min_players,
                      max_players: game.max_players,
                      play_duration_minutes: game.play_duration_minutes,
                      tier: game.subscription_tier,
                      rating: 0,
                      primary_image_url: game.primary_image_url,
                    } as StaticGame & { primary_image_url?: string | null }
                  : game as StaticGame
                return (
                  <GameCard
                    key={game.id}
                    game={card}
                    isSelected={isSelected}
                    isDisabled={isFull}
                    onToggle={() => onToggle(tier, game.id)}
                  />
                )
              })}
            </div>
          </div>
        )
      })}

      {/* زر التالي */}
      <div className="subs-step1-footer">
        <button className="subs-btn-ghost" onClick={onBack}>
          <ArrowRight size={14} className="dir-flip" /> {t('رجوع لاختيار الباقة', 'Back to plan selection')}
        </button>
        <button className="subs-btn-primary" onClick={onNext} disabled={totalSelected < totalRequired}>
          {t(`التالي: تحديد موعد التوصيل (${totalSelected} / ${totalRequired})`, `Next: Set delivery date (${totalSelected} / ${totalRequired})`)} <ArrowLeft size={14} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}

/* ── بطاقة اللعبة ── */
function GameCard({ game, isSelected, isDisabled, onToggle }: {
  game: StaticGame & { primary_image_url?: string | null }
  isSelected: boolean; isDisabled: boolean; onToggle: () => void
}) {
  const { t } = usePreferences()

  return (
    <div className={`sg-card${isSelected ? ' selected' : ''}${isDisabled ? ' disabled' : ''}`} onClick={() => !isDisabled && onToggle()}>
      {/* صورة */}
      <div className="sg-img-wrap">
        {game.primary_image_url
          ? <img src={game.primary_image_url} alt={game.name} loading="lazy" />
          : null}
        <span className="sg-available">{t('متاحة', 'Available')}</span>
        {game.rating > 0 && <span className="sg-rating"><Star size={11} weight="fill" /> {game.rating}</span>}
        <button
          type="button"
          className={`sg-fav${isSelected ? ' on' : ''}`}
          onClick={(e) => { e.stopPropagation(); !isDisabled && onToggle() }}
          aria-label={isSelected ? t('إلغاء الاختيار', 'Deselect') : t('اختيار', 'Select')}
        >
          <Heart size={14} weight={isSelected ? 'fill' : 'regular'} />
        </button>
      </div>

      {/* محتوى */}
      <div className="sg-body">
        <span className="sg-category">{game.category}</span>
        <h4 className="sg-name">{game.name}</h4>
        {game.description && <p className="sg-desc">{game.description}</p>}

        <div className="sg-meta">
          <span><UsersThree size={12} /> {game.min_players}-{game.max_players} {t('لاعبين', 'players')}</span>
          <span><Clock size={12} /> {game.play_duration_minutes} {t('دقيقة', 'min')}</span>
        </div>

        <div className="sg-prices">
          <div className="sg-price-item">
            <span className="sg-price-label">{t('استئجار من', 'Rent from')}</span>
            <span className="sg-price-val sg-price-rent">{Math.round(parseFloat(game.rental_price_per_day) * 150)} {t('ل.س/يوم', 'SYP/day')}</span>
          </div>
        </div>

        <button
          type="button"
          className={`sg-select-btn${isSelected ? ' selected' : ''}`}
          onClick={(e) => { e.stopPropagation(); !isDisabled && onToggle() }}
          disabled={isDisabled}
        >
          {isSelected ? t('✓ تم الاختيار', '✓ Selected') : t('+ اختيار اللعبة', '+ Select game')}
        </button>
      </div>
    </div>
  )
}

/* ── خطوة ٢: موعد التوصيل ── */
function StepDelivery({ deliveryDate, setDeliveryDate, today, onNext, onBack }: {
  deliveryDate: string; setDeliveryDate: (d: string) => void
  today: string; onNext: () => void; onBack: () => void
}) {
  const { t } = usePreferences()
  return (
    <div className="subs-step-card">
      <h2 className="subs-step-title">{t('إيمتى بتحب يوصلك أول صندوق؟', 'When do you want your first box?')}</h2>
      <p className="subs-step-desc">{t('التوصيل مجاني لكل المشتركين. وفيك تبدّل ألعابك أسبوعياً قبل 24 ساعة من موعد التوصيل.', 'Free delivery for all subscribers. Swap weekly up to 24h before delivery.')}</p>
      <div className="subs-step-field">
        <label className="subs-step-label"><CalendarCheck size={15} weight="duotone" />{t('تاريخ أول توصيل', 'First delivery date')}</label>
        <DatePicker value={deliveryDate} onChange={setDeliveryDate} min={today} placeholder={t('اختر تاريخ', 'Pick a date')} />
      </div>
      <div className="subs-step-actions">
        <button className="subs-btn-ghost" onClick={onBack}>
          <ArrowRight size={14} className="dir-flip" /> {t('رجوع للألعاب', 'Back to games')}
        </button>
        <button className="subs-btn-primary" onClick={onNext} disabled={!deliveryDate}>
          {t('التالي: مراجعة وتأكيد', 'Next: Review & confirm')} <ArrowLeft size={14} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}

/* ── خطوة ٣: التأكيد ── */
function StepConfirm({ plan, selectedGames, totalSelected, totalRequired, deliveryDate, catalog, onBack }: {
  plan: Plan; selectedGames: Record<'A' | 'B' | 'C', number[]>
  totalSelected: number; totalRequired: number
  deliveryDate: string
  catalog: import('../../lib/types').SubscriptionCatalog | null
  onBack: () => void
}) {
  const { t } = usePreferences()
  const { notify } = useToast()
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  /* نجمع كل ألعاب الكتالوج في قائمة واحدة للبحث */
  const allCatalogGames = catalog
    ? [...catalog.A, ...catalog.B, ...catalog.C]
    : null

  /* قائمة الألعاب المختارة مع بيانات الفئة */
  const chosenGames = Object.entries(selectedGames).flatMap(([tier, ids]) =>
    ids.map((id) => {
      /* نبحث أولاً بالكتالوج الحقيقي، ثم نرجع للثابت */
      const fromCatalog = allCatalogGames?.find((g) => g.id === id)
      if (fromCatalog) {
        return {
          id: fromCatalog.id,
          name: fromCatalog.name,
          tier: tier as 'A' | 'B' | 'C',
          rental_price_per_day: fromCatalog.rental_price_per_day,
        }
      }
      const fromStatic = STATIC_GAMES.find((g) => g.id === id)
      return fromStatic ? { id: fromStatic.id, name: fromStatic.name, tier: tier as 'A' | 'B' | 'C', rental_price_per_day: fromStatic.rental_price_per_day } : null
    })
  ).filter((x): x is { id: number; name: string; tier: 'A' | 'B' | 'C'; rental_price_per_day: string } => x !== null)

  /* إرسال حقيقي للباك إند: POST /subscriptions — منطابق الباقة المعروضة
     بباقة B2C من السيرفر حسب عدد الألعاب بالأسبوع (٢ / ٣ / ٥) */
  const undo = useUndoSend()

  async function handleConfirm() {
    if (!user) {
      notify(t('سجّل دخول أولاً لتأكيد الاشتراك.', 'Log in first to confirm your subscription.'))
      navigate('/login?next=/subscriptions')
      return
    }
    if (isAdmin) {
      notify(t('حسابات الإدارة ما بتشترك.', "Admin accounts can't subscribe."))
      return
    }

    undo.start(() => void (async () => {
    setSubmitting(true)
    try {
      const serverPackages = await packagesApi.list('B2C')
      const weeklyCount = plan.gamesPerWeek
      /* نحاول المطابقة بالاسم أولاً (لو الباقة جاية من السيرفر)، ثم بعدد الألعاب */
      const match =
        serverPackages.find((p: any) => p.name === plan.id) ??
        serverPackages.find((p: any) => p.games_per_week === weeklyCount && p.max_c_games === plan.maxC) ??
        serverPackages.find((p: any) => p.games_per_week === weeklyCount)

      if (!match) {
        notify(t('ما لقينا باقة مطابقة على السيرفر، تواصل مع الإدارة.', 'No matching plan found on the server — contact the admin.'), 'error')
        return
      }

      const created = await subscriptionsApi.create(match.id)
      notify(
        t(
          `تم تسجيل اشتراكك (طلب #${created.id})! رح توافق عليه الإدارة ونتواصل معك لتحديد الألعاب والتوصيل.`,
          `Your subscription is registered (request #${created.id})! Our team will approve it and contact you to arrange games and delivery.`,
        ),
        'success',
      )
      navigate('/account?tab=subscriptions')
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
    })())
  }

  return (
    <div className="subs-step-card subs-step-card--wide">
      {undo.dialog}
      <h2 className="subs-step-title">{t('ملخص اشتراكك الأسبوعي', 'Your weekly subscription summary')}</h2>

      <div className="subs-confirm-card">
        {/* شبكة المعلومات */}
        <div className="subs-confirm-grid">
          {/* الباقة */}
          <div className="subs-confirm-cell">
            <span className="subs-confirm-label">{t('الباقة المختارة:', 'Selected plan:')}</span>
            <span className="subs-confirm-val subs-confirm-val--bold">{t(plan.nameAr, plan.nameEn)}</span>
          </div>
          {/* تاريخ أول توصيل */}
          <div className="subs-confirm-cell">
            <span className="subs-confirm-label">{t('تاريخ أول توصيل:', 'First delivery date:')}</span>
            <span className="subs-confirm-val">{deliveryDate}</span>
          </div>
          {/* طريقة الدفع */}
          <div className="subs-confirm-cell">
            <span className="subs-confirm-label">{t('طريقة الدفع:', 'Payment method:')}</span>
            <span className="subs-confirm-val subs-confirm-val--bold">{t('الدفع كاش عند أول توصيل', 'Cash on first delivery')}</span>
          </div>
          {/* الألعاب */}
          <div className="subs-confirm-cell subs-confirm-cell--full">
            <span className="subs-confirm-label">{t('الألعاب المختارة للأسبوع الأول:', 'Games selected for first week:')}</span>
            <div className="subs-confirm-games">
              {chosenGames.map((game) => (
                <span key={game.id} className={`subs-confirm-chip subs-confirm-chip--${game.tier.toLowerCase()}`}>
                  {game.tier === 'A' ? '🎲' : game.tier === 'B' ? '🃏' : '♟️'} {game.name}
                  <span className="subs-confirm-chip-tier">{t(`(فئة ${game.tier})`, `(Tier ${game.tier})`)}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* صف السعر */}
        <div className="subs-confirm-price-row">
          <span className="subs-confirm-price-label">{t('قيمة الاشتراك الشهري:', 'Monthly subscription value:')}</span>
          <span className="subs-confirm-price-val">{plan.priceAr} ل.س</span>
        </div>
      </div>
      {/* موافقة الشروط */}
      <label className="subs-confirm-terms">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="subs-confirm-terms-check"
        />
        <span>{t('أوافق على شروط الاشتراك الأسبوعي والحفاظ على نظافة وسلامة قطع الألعاب.', 'I agree to the weekly subscription terms and to keep game pieces clean and safe.')}</span>
      </label>

      {/* أزرار */}
      <div className="subs-step-actions">
        <button className="subs-btn-ghost" onClick={onBack}>
          <ArrowRight size={14} className="dir-flip" /> {t('رجوع', 'Back')}
        </button>
        <button className="subs-btn-primary" onClick={handleConfirm} disabled={!agreed || submitting}>
          {submitting ? t('جارٍ الإرسال...', 'Submitting...') : t('تأكيد وتفعيل الاشتراك', 'Confirm & activate subscription')} <ArrowLeft size={14} className="dir-flip" />
        </button>
      </div>
    </div>
  )
}

