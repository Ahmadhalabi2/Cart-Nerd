import type { Package } from '../../lib/types'
import type { StaticGame } from './GamePicker'

export const STATIC_GAMES: StaticGame[] = [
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


/* ══════════════════════════════════════════
   بيانات الباقات
══════════════════════════════════════════ */
export type PlanId = 'lamma' | 'sabra' | 'mohtarifin'
export type TabId = 'b2c' | 'b2b'
/** count = أقصى عدد ممكن من هالفئة بالأسبوع (A وB حتى عدد ألعاب الأسبوع، C حتى max_c_games) */
export interface TierAlloc { tier: 'A' | 'B' | 'C'; count: number }

export interface Plan {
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

export const B2C_PLANS: Plan[] = [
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
export function packageToPlan(pkg: Package): Plan {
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
