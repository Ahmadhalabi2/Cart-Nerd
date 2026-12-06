import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowsCounterClockwise, CalendarCheck, CaretDown, CheckCircle, ClipboardText, Coffee, Gift, MagnifyingGlass, Package, Question, ShieldCheck, ShoppingBagOpen, Sparkle, Tote, Truck, UserPlus } from '@phosphor-icons/react'
import { ITEM_STATUS_FLOW, ITEM_STATUS_LABEL } from '../../lib/format'
import type { OrderItemStatus } from '../../lib/types'
import './HowItWorks.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'


/*
 * كل المعلومات بهالصفحة مطابقة لقواعد السيرفر الحالية:
 * - الإيجار 1..30 يوم لكل لعبة، وتاريخ البداية من اليوم لحد 7 أيام، السعر = سعر اليوم × الأيام × الكمية
 * - الإيجار والشراء طلبين منفصلين (الكمية حسب المخزون)
 * - الاشتراك الأسبوعي: باقات 2/3/5 ألعاب بالأسبوع، فئات A/B/C (C محدودة)، 4 أسابيع، الدفع كاش عند أول توصيل،
 *   اختيار الألعاب بعد موافقة الإدارة وقبل المهلة، أول توصيل بعد 24 ساعة من التثبيت، والإلغاء بسياسة استرجاع
 * - حجز المقهى مجاني وبيتأكد فوراً، وبينلغى لحد ساعتين قبل الموعد
 * - الشراء بس للعبة استأجرتها ورجعت وانفحصت (حالة "مكتمل")
 * - الكوبونات للإيجار بس، مخصصة للحساب، مرة وحدة وضمن الصلاحية
 * - التسجيل بكود تأكيد على الإيميل (6 أرقام، 5 دقايق)
 * - التوصيل لعنوان (ما في استلام أو طريقة دفع محددة بالنظام حالياً، فما منذكرهم)
 */

type T = (ar: string, en: string) => string

const getJourney = (t: T): { icon: ReactNode; title: string; text: ReactNode }[] => [
  {
    icon: <MagnifyingGlass weight="duotone" />,
    title: t('اختار لعبتك', 'Pick your game'),
    text: (
      <>
        {t(
          'تصفّح المكتبة وفلتر حسب الفئة وعدد اللاعبين والوقت والعمر، أو جاوب على أسئلة',
          'Browse the library and filter by category, players, play time and age, or answer the',
        )}{' '}
        <Link to="/quiz">{t('«محتار؟»', '“Not sure?”')}</Link>{' '}
        {t('ومنرشّحلك الأنسب.', "quiz and we'll suggest the best fit.")}
      </>
    ),
  },
  {
    icon: <Tote weight="duotone" />,
    title: t('حطّها بالسلة', 'Add it to your cart'),
    text: t(
      'اختار إيجار أو شراء، وحدد الكمية. وللإيجار حدد عدد الأيام: من يوم واحد لحد 30 يوم.',
      'Choose rent or buy, then set the quantity. For rentals, pick the number of days: from 1 up to 30.',
    ),
  },
  {
    icon: <UserPlus weight="duotone" />,
    title: t('سجّل حسابك', 'Create your account'),
    text: t(
      'حساب بالإيميل بدقيقة، ومنبعتلك كود تأكيد من 6 أرقام صالح لـ 5 دقايق.',
      "Sign up with your email in a minute, and we'll send you a 6-digit verification code that's valid for 5 minutes.",
    ),
  },
  {
    icon: <ClipboardText weight="duotone" />,
    title: t('أكّد الطلب', 'Confirm your order'),
    text: t(
      'اكتب عنوان التوصيل أو اختار من عناوينك المحفوظة. وللإيجار اختار تاريخ بداية التوصيل (من اليوم لحد 7 أيام)، وإذا معك كوبون ضيفه على طلب الإيجار.',
      'Enter a delivery address or pick a saved one. For rentals, choose the delivery start date (from today up to 7 days ahead), and add a coupon if you have one.',
    ),
  },
  {
    icon: <Truck weight="duotone" />,
    title: t('تابع طلبك', 'Track your order'),
    text: (
      <>
        {t('من صفحة', 'On the')} <Link to="/orders">{t('«طلباتي»', '“My orders”')}</Link>{' '}
        {t(
          'بتشوف حالة كل لعبة خطوة بخطوة لحد ما توصلك.',
          "page, you can follow each game step by step until it reaches you.",
        )}
      </>
    ),
  },
  {
    icon: <ArrowsCounterClockwise weight="duotone" />,
    title: t('العب ورجّعها', 'Play and return it'),
    text: t(
      'خلصت مدة الإيجار؟ بترجع اللعبة، منفحصها، والطلب بيصير «مكتمل». وإذا حبيتها، صار فيك تشتريها!',
      'Rental over? The game comes back, we inspect it, and the order is marked “Completed”. Loved it? Now you can buy it!',
    ),
  },
]

const getSubSteps = (t: T): { icon: ReactNode; title: string; text: ReactNode }[] => [
  {
    icon: <Package weight="duotone" />,
    title: t('اختار باقتك', 'Pick your plan'),
    text: t(
      'باقات بـ 2 أو 3 أو 5 ألعاب بالأسبوع. الألعاب مقسّمة لفئات A وB وC، وفئة C إلها حد أعلى حسب الباقة.',
      'Plans with 2, 3 or 5 games a week. Games are grouped into tiers A, B and C, and tier C has a cap depending on the plan.',
    ),
  },
  {
    icon: <ClipboardText weight="duotone" />,
    title: t('قدّم الطلب', 'Send your request'),
    text: t(
      'بتراجع الإدارة طلبك وبتوافق عليه. الدفع كاش عند أول توصيل.',
      'Our team reviews and approves your request. Payment is cash at the first delivery.',
    ),
  },
  {
    icon: <CalendarCheck weight="duotone" />,
    title: t('اختار ألعاب 4 أسابيع', 'Choose games for 4 weeks'),
    text: (
      <>
        {t('بعد الموافقة، من', 'Once approved, from')}{' '}
        <Link to="/account?tab=subscriptions">{t('«اشتراكاتي»', '“My subscriptions”')}</Link>{' '}
        {t(
          'اختار ألعاب كل أسبوع وموعد أول توصيل (بعد 24 ساعة على الأقل)، قبل انتهاء مهلة الاختيار.',
          'pick the games for each week and the first delivery date (at least 24 hours ahead), before the selection deadline.',
        )}
      </>
    ),
  },
  {
    icon: <Truck weight="duotone" />,
    title: t('استلم كل أسبوع', 'Receive every week'),
    text: t(
      'بتوصلك ألعاب كل أسبوع لمدة 4 أسابيع، وبتشوف ألعابك حسب الأسبوع بزر «عرض ألعابي».',
      'Games reach you every week for 4 weeks, and you can see them by week with the “View my games” button.',
    ),
  },
]

const getStatusInfo = (t: T): Record<OrderItemStatus, string> => ({
  PENDING: t('وصلنا طلبك وعم نراجعه.', "We got your order and we're reviewing it."),
  CONFIRMED: t('تأكدنا من توفر الألعاب وثبّتنا طلبك.', "We've checked the games are available and confirmed your order."),
  PREPARING: t('عم نجهّز الألعاب ونتأكد إنها كاملة ونضيفة.', "We're getting the games ready and making sure they're complete and clean."),
  DELIVERING: t('اللعبة طالعة لعنوانك.', 'The game is on its way to your address.'),
  DELIVERED: t('وصلتك! بالإيجار، من هون بيبلّش عدّ الأيام.', "It's arrived! For rentals, this is when the day count starts."),
  RETURNED: t('رجعت اللعبة وعم نفحصها.', 'The game is back and we are inspecting it.'),
  COMPLETED: t('بالإيجار: رجعت اللعبة وانفحصت. بالشراء: صارت إلك.', "Rentals: the game is back and inspected. Purchases: it's all yours."),
  CANCELLED: t('انلغى الطلب قبل ما يطلع للتوصيل. فيك تلغيه بنفسك وهو «قيد المراجعة».', 'The order was cancelled before it left. You can cancel it yourself while it is “Under review”.'),
})

const getFaq = (t: T): { q: string; a: ReactNode }[] => [
  {
    q: t('ليش لازم أستأجر اللعبة قبل ما أشتريها؟', 'Why do I have to rent a game before buying it?'),
    a: t(
      'لأنو هدفنا تشتري لعبة جرّبتها وحبّيتها. الشراء بينفتح للعبة بعد ما يكون عندك طلب إيجار إلها رجعت فيه اللعبة وانفحصت وصار «مكتمل».',
      "Because we want you to buy a game you've tried and loved. Buying unlocks once you have a rental order for that game that was returned, inspected and marked “Completed”.",
    ),
  },
  {
    q: t('قديش فيني أستأجر اللعبة؟', 'How long can I rent a game for?'),
    a: t(
      'من يوم واحد لحد 30 يوم، وكل لعبة بالسلة إلها مدتها الخاصة. بتختار تاريخ بداية التوصيل (من اليوم لحد 7 أيام قدّام)، والعدّ بيبلّش من يوم ما توصلك اللعبة، مش من يوم الطلب.',
      'Anywhere from 1 to 30 days, and each game in your cart has its own period. You choose the delivery start date (from today up to 7 days ahead), and the count starts the day the game reaches you, not the day you order.',
    ),
  },
  {
    q: t('كيف بينحسب سعر الإيجار؟', 'How is the rental price calculated?'),
    a: (
      <>
        {t(
          'سعر اليوم × عدد الأيام × عدد النسخ. مثلاً: لعبة سعر يومها 2 ل.س، لـ 3 أيام، نسختين =',
          'Daily price × number of days × number of copies. For example: a game at 2 SYP/day, for 3 days, 2 copies =',
        )}{' '}
        <b>{t('12 ل.س', '12 SYP')}</b>.
      </>
    ),
  },
  {
    q: t('كم لعبة ونسخة فيني أطلب بمرة وحدة؟', 'How many games and copies can I order at once?'),
    a: t(
      'فيك تطلب أكتر من لعبة بنفس الطلب، وكل لعبة بالكمية اللي بدك ياها حسب النسخ المتوفرة. وإذا ما في نسخ كافية بالتواريخ اللي اخترتها، بنخبرك ونطلب منك تخفّف الكمية أو تغيّر تاريخ التوصيل.',
      "You can order several games in the same order, each in the quantity you want, depending on available copies. If there aren't enough copies for your dates, we'll tell you and ask you to lower the quantity or change the delivery date.",
    ),
  },
  {
    q: t('فيني أطلب إيجار وشراء سوا؟', 'Can I rent and buy in the same order?'),
    a: t(
      'أكيد، بس من السلة بينبعتوا كطلبين منفصلين: واحد للإيجار وواحد للشراء.',
      'Sure, but from the cart they go out as two separate orders: one for rentals and one for purchases.',
    ),
  },
  {
    q: t('كيف بستعمل كوبون الخصم؟', 'How do I use a discount coupon?'),
    a: t(
      'الكوبونات بتكون مخصصة لحسابك وبتنطبق على طلبات الإيجار. كل كوبون بينستعمل مرة وحدة وضمن مدة صلاحيته، وبعضها إله حد أدنى لقيمة الطلب. الخصم ما بيتجاوز قيمة الطلب أبداً.',
      'Coupons are tied to your account and apply to rental orders. Each coupon can be used once within its validity period, and some have a minimum order value. A discount never exceeds the order total.',
    ),
  },
  {
    q: t('كيف بيشتغل الاشتراك الأسبوعي؟', 'How does the weekly subscription work?'),
    a: (
      <>
        {t(
          'بتختار باقة (2 أو 3 أو 5 ألعاب بالأسبوع) وبتقدّم الطلب، والإدارة بتراجعه وبتوافق عليه. بعد الموافقة بتختار ألعاب الأسابيع الأربعة وموعد أول توصيل من',
          'You pick a plan (2, 3 or 5 games a week) and send the request, and our team reviews and approves it. Once approved, you choose the games for all four weeks and the first delivery date from',
        )}{' '}
        <Link to="/account?tab=subscriptions">{t('«اشتراكاتي»', '“My subscriptions”')}</Link>
        {t(
          '. الدفع كاش عند أول توصيل، وبتوصلك ألعاب جديدة كل أسبوع لمدة شهر (4 توصيلات).',
          '. Payment is cash at the first delivery, and new games reach you every week for a month (4 deliveries).',
        )}
      </>
    ),
  },
  {
    q: t('شو هي فئات الألعاب A وB وC بالاشتراك؟', 'What are tiers A, B and C in a subscription?'),
    a: t(
      'الألعاب بالاشتراك مقسّمة لفئات A وB وC. بتختار ألعابك كل أسبوع من أي فئة ضمن عدد ألعاب باقتك، بس فئة C إلها حد أعلى حسب الباقة (وبعض الباقات ما فيها فئة C).',
      'Subscription games are grouped into tiers A, B and C. Each week you pick games from any tier up to your plan’s game count, but tier C has a cap depending on the plan (some plans have no tier C).',
    ),
  },
  {
    q: t('إيمتى لازم أختار ألعاب الاشتراك؟', 'When do I have to choose my subscription games?'),
    a: t(
      'بعد ما توافق الإدارة على اشتراكك وقبل انتهاء مهلة الاختيار الظاهرة بصفحة اشتراكاتي. أول توصيل لازم يكون بعد 24 ساعة على الأقل من تثبيت اختيارك. إذا خلصت المهلة بدون ما تختار، بيتلغى الاشتراك ورجعلك المبلغ.',
      'After our team approves your subscription and before the selection deadline shown on My subscriptions. The first delivery must be at least 24 hours after you confirm your choice. If the deadline passes without a choice, the subscription is cancelled and refunded.',
    ),
  },
  {
    q: t('فيني ألغي اشتراكي؟ وشو بصير بالمبلغ؟', 'Can I cancel my subscription? What about my money?'),
    a: t(
      'أكيد، من صفحة اشتراكاتي. الإلغاء بيمشي حسب سياسة الاسترجاع، وإذا في مبلغ مستحق بيظهرلك «قيد المعالجة» لحد ما تأكّد الإدارة إنها دفعتلك ياه، وبعدها «تم الاسترجاع» مع التاريخ.',
      'Sure, from My subscriptions. Cancellation follows the refund policy, and if you are owed money it shows as “being processed” until our team confirms it has paid you, then “Refunded” with the date.',
    ),
  },
  {
    q: t('كيف بحجز لعبة بمقهى؟ وبقدر ألغي؟', 'How do I book a game at a café? Can I cancel?'),
    a: (
      <>
        {t('افتح صفحة المقهى، اختار اللعبة والتاريخ والوقت وعدد اللاعبين، والحجز مجاني وبيتأكد فوراً. فيك تلغيه من', 'Open the café page, pick the game, date, time and number of players. Booking is free and confirmed instantly. You can cancel it from')}{' '}
        <Link to="/account?tab=bookings">{t('«حجوزاتي»', '“My bookings”')}</Link>
        {t(' لحد ساعتين قبل الموعد.', ' up to 2 hours before it starts.')}
      </>
    ),
  },
  {
    q: t('ما وصلني كود التأكيد، شو أعمل؟', "I didn't get the verification code. What should I do?"),
    a: t(
      'تأكد من الإيميل وشوف مجلد الرسائل غير المرغوبة. الكود صالح لـ 5 دقايق، وإذا خلص فيك تطلب كود جديد من نفس الصفحة.',
      'Double-check your email address and look in your spam folder. The code is valid for 5 minutes, and if it expires you can request a new one from the same page.',
    ),
  },
  {
    q: t('وين بشوف طلباتي وحالتها؟', 'Where can I see my orders and their status?'),
    a: (
      <>
        {t('بعد تسجيل الدخول، من صفحة', 'After signing in, on the')}{' '}
        <Link to="/orders">{t('«طلباتي»', '“My orders”')}</Link>
        {t('. كل لعبة بالطلب إلها حالتها لحالها.', ' page. Each game in an order has its own status.')}
      </>
    ),
  },
]

export default function HowItWorks() {
  const { t } = usePreferences()
  usePageMeta(
    t('كيف تشتغل؟', 'How it works'),
    t(
      'دليلك السريع لكرت ونرد: الإيجار والشراء، خطوات الطلب، حالات التوصيل، والأسئلة الشائعة.',
      'Your quick guide to Kart W Nard: renting and buying, ordering steps, delivery stages, and FAQs.',
    ),
  )
  const journey = useMemo(() => getJourney(t), [t])
  const subSteps = useMemo(() => getSubSteps(t), [t])
  const statusInfo = useMemo(() => getStatusInfo(t), [t])
  const faq = useMemo(() => getFaq(t), [t])

  return (
    <main className="hiw">
      {/* ═════════ HERO ═════════ */}
      <header className="hiw-hero container">
        <span className="hiw-eyebrow">
          <Sparkle size={14} weight="fill" aria-hidden="true" />
          {t('دليلك السريع', 'Your quick guide')}
        </span>
        <h1>{t('كيف بتشتغل كرت ونرد؟', 'How does Kart W Nard work?')}</h1>
        <p>
          {t(
            'من أول ما تختار اللعبة لحد ما تجتمع اللمة حوالين الطاولة. كل شي واضح وبخطوات بسيطة.',
            'From picking a game to gathering everyone around the table. Everything is clear, in a few simple steps.',
          )}
        </p>
        <div className="hiw-hero-actions">
          <Link className="primary-btn" to="/games">
            {t('تصفّح الألعاب', 'Browse games')}
            <ArrowLeft size={16} aria-hidden="true" className="dir-flip" />
          </Link>
          <Link className="ghost-btn" to="/quiz">
            <Question size={16} aria-hidden="true" />
            {t('محتار؟ خلينا نخترلك', 'Not sure? Let us pick for you')}
          </Link>
        </div>

        <ul className="hiw-facts">
          <li>
            <CalendarCheck weight="duotone" aria-hidden="true" />
            <span>
              <b>{t('من يوم لـ 30 يوم', 'From 1 to 30 days')}</b>
              {t('مدة الإيجار', 'rental period')}
            </span>
          </li>
          <li>
            <Package weight="duotone" aria-hidden="true" />
            <span>
              <b>{t('اشتراك أسبوعي', 'Weekly subscription')}</b>
              {t('4 توصيلات بالشهر', '4 deliveries a month')}
            </span>
          </li>
          <li>
            <Truck weight="duotone" aria-hidden="true" />
            <span>
              <b>{t('توصيل لعنوانك', 'Delivered to you')}</b>
              {t('وتتبّع خطوة بخطوة', 'with step-by-step tracking')}
            </span>
          </li>
        </ul>
      </header>

      {/* ═════════ طريقتين ═════════ */}
      <section className="hiw-section container" aria-labelledby="hiw-modes">
        <div className="hiw-heading">
          <span className="hiw-kicker">{t('طريقتين لتلعب', 'Two ways to play')}</span>
          <h2 id="hiw-modes">{t('جرّب بالإيجار… وامتلك اللي بتحبه', 'Try it by renting… and own the ones you love')}</h2>
        </div>

        <div className="hiw-modes">
          <article className="hiw-mode hiw-mode--rent">
            <span className="hiw-mode-icon" aria-hidden="true">
              <CalendarCheck weight="duotone" />
            </span>
            <h3>{t('استأجر', 'Rent')}</h3>
            <p className="hiw-mode-lead">{t('العب باللعبة للمدة اللي بدك ياها وبس.', 'Play the game for as long as you want, and that’s it.')}</p>
            <ul>
              <li>
                <CheckCircle weight="fill" aria-hidden="true" />
                {t('بتدفع حسب الأيام: سعر اليوم × الأيام × الكمية', 'Pay by the day: daily price × days × quantity')}
              </li>
              <li>
                <CheckCircle weight="fill" aria-hidden="true" />
                {t('المدة من يوم واحد لحد 30 يوم', 'Rent for anywhere from 1 to 30 days')}
              </li>
              <li>
                <CheckCircle weight="fill" aria-hidden="true" />
                {t('بتختار تاريخ بداية التوصيل (لحد 7 أيام من اليوم)', 'Pick your delivery start date (up to 7 days from today)')}
              </li>
              <li>
                <CheckCircle weight="fill" aria-hidden="true" />
                {t('عدّ الأيام بيبلّش من يوم ما توصلك اللعبة', 'The day count starts when the game reaches you')}
              </li>
              <li>
                <Gift weight="fill" aria-hidden="true" />
                {t('كوبونات الخصم بتنطبق على الإيجار', 'Discount coupons apply to rentals')}
              </li>
            </ul>
          </article>

          <article className="hiw-mode hiw-mode--buy">
            <span className="hiw-mode-icon" aria-hidden="true">
              <ShoppingBagOpen weight="duotone" />
            </span>
            <h3>{t('اشتري', 'Buy')}</h3>
            <p className="hiw-mode-lead">{t('حبّيت اللعبة؟ خليها جزء من كل لمّة.', 'Loved the game? Make it part of every get-together.')}</p>
            <ul>
              <li>
                <ShieldCheck weight="fill" aria-hidden="true" />
                {t(
                  'جرّب قبل ما تشتري: الشراء متاح للألعاب اللي استأجرتها ورجّعتها',
                  "Try before you buy: purchasing is available for games you've rented and returned",
                )}
              </li>
              <li>
                <CheckCircle weight="fill" aria-hidden="true" />
                {t('بتدفع سعر الشراء مرة وحدة وبتصير إلك', 'Pay the purchase price once and it’s yours')}
              </li>
              <li>
                <CheckCircle weight="fill" aria-hidden="true" />
                {t('طلب الشراء بينبعت لحاله، منفصل عن الإيجار', 'Purchase orders are sent on their own, separate from rentals')}
              </li>
            </ul>
          </article>
        </div>
      </section>

      {/* ═════════ الرحلة ═════════ */}
      <section className="hiw-section container" aria-labelledby="hiw-journey">
        <div className="hiw-heading">
          <span className="hiw-kicker">{t('خطوة بخطوة', 'Step by step')}</span>
          <h2 id="hiw-journey">{t('رحلتك من الاختيار للّمة', 'From picking a game to game night')}</h2>
        </div>

        <ol className="hiw-journey">
          {journey.map((s, i) => (
            <li key={s.title} className="hiw-step">
              <span className="hiw-step-marker" aria-hidden="true">
                <span className="hiw-step-icon">{s.icon}</span>
                <span className="hiw-step-num">{i + 1}</span>
              </span>
              <div className="hiw-step-body">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ═════════ الاشتراك الأسبوعي ═════════ */}
      <section className="hiw-section container" aria-labelledby="hiw-subs">
        <div className="hiw-heading">
          <span className="hiw-kicker">{t('الاشتراك الأسبوعي', 'Weekly subscription')}</span>
          <h2 id="hiw-subs">{t('ألعاب جديدة عند بابك كل أسبوع', 'New games at your door every week')}</h2>
          <p>
            {t(
              'اشترك بباقة وخلّي كل أسبوع بلعبة جديدة، بدل ما تطلب كل مرة.',
              'Subscribe to a plan and get a fresh game every week, instead of ordering each time.',
            )}
          </p>
        </div>

        <ol className="hiw-journey">
          {subSteps.map((s, i) => (
            <li key={s.title} className="hiw-step">
              <span className="hiw-step-marker" aria-hidden="true">
                <span className="hiw-step-icon">{s.icon}</span>
                <span className="hiw-step-num">{i + 1}</span>
              </span>
              <div className="hiw-step-body">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="hiw-hero-actions" style={{ marginTop: 'var(--space-6)' }}>
          <Link className="primary-btn" to="/subscriptions">
            {t('شوف الباقات', 'See the plans')}
            <ArrowLeft size={16} aria-hidden="true" className="dir-flip" />
          </Link>
        </div>
      </section>

      {/* ═════════ حالات الطلب ═════════ */}
      <section className="hiw-section container" aria-labelledby="hiw-status">
        <div className="hiw-heading">
          <span className="hiw-kicker">{t('تتبّع طلبك', 'Track your order')}</span>
          <h2 id="hiw-status">{t('شو معنى حالة طلبك؟', 'What does your order status mean?')}</h2>
          <p>
            {t(
              'كل لعبة بطلبك بتمشي بهالمراحل، وبتشوفها من صفحة «طلباتي».',
              'Every game in your order goes through these stages, which you can follow on the “My orders” page.',
            )}
          </p>
        </div>

        <ol className="hiw-status">
          {ITEM_STATUS_FLOW.map((st, i) => (
            <li key={st} className="hiw-status-item">
              <span className="hiw-status-dot" aria-hidden="true">
                {i + 1}
              </span>
              <b>{ITEM_STATUS_LABEL[st]}</b>
              <p>{statusInfo[st]}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ═════════ المقاهي ═════════ */}
      <section className="hiw-section container">
        <div className="hiw-cafes">
          <span className="hiw-cafes-icon" aria-hidden="true">
            <Coffee weight="duotone" />
          </span>
          <div>
            <h2>{t('ما بدك تستأجر؟ العب عند شركائنا!', "Don't want to rent? Play at our partners!")}</h2>
            <p>
              {t(
                'مقاهي شركائنا عندها مكتبة من ألعاب كرت ونرد جاهزة. شوف ألعاب كل مقهى واحجز لعبة بالوقت اللي بدك ياه: الحجز مجاني وبيتأكد فوراً، وبتلغيه لحد ساعتين قبل الموعد.',
                'Our partner cafés have a ready library of Kart W Nard games. Browse each café’s games and book one for the time you want: booking is free, confirmed instantly, and you can cancel up to 2 hours before.',
              )}
            </p>
          </div>
          <Link className="primary-btn" to="/cafes">
            {t('اكتشف المقاهي', 'Explore cafés')}
            <ArrowLeft size={16} aria-hidden="true" className="dir-flip" />
          </Link>
        </div>
      </section>

      {/* ═════════ أسئلة شائعة ═════════ */}
      <section className="hiw-section container" aria-labelledby="hiw-faq">
        <div className="hiw-heading">
          <span className="hiw-kicker">{t('عندك سؤال؟', 'Got a question?')}</span>
          <h2 id="hiw-faq">{t('أسئلة بتتكرر كتير', 'Frequently asked questions')}</h2>
        </div>

        <div className="hiw-faq">
          {faq.map((f, i) => (
            <details key={f.q} className="hiw-faq-item" open={i === 0}>
              <summary>
                <span>{f.q}</span>
                <CaretDown size={18} aria-hidden="true" className="hiw-faq-caret" />
              </summary>
              <div className="hiw-faq-answer">{f.a}</div>
            </details>
          ))}
        </div>
      </section>

      {/* ═════════ CTA ═════════ */}
      <section className="hiw-cta container">
        <h2>{t('جاهز تبلّش اللمة؟', 'Ready to get the game night started?')}</h2>
        <p>
          {t(
            'اختار لعبتك هلّق، أو خلّي «محتار؟» يخترلك بـ 5 أسئلة.',
            'Pick your game now, or let “Not sure?” choose one for you in 5 questions.',
          )}
        </p>
        <div className="hiw-hero-actions">
          <Link className="primary-btn" to="/games">
            {t('تصفّح الألعاب', 'Browse games')}
            <ArrowLeft size={16} aria-hidden="true" className="dir-flip" />
          </Link>
          <Link className="ghost-btn" to="/quiz">
            {t('جرّب «محتار؟»', 'Try “Not sure?”')}
          </Link>
        </div>
      </section>
    </main>
  )
}
