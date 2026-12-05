import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, CalendarCheck, ClipboardText, Coins, Gift, Package, ShieldCheck, ShoppingBagOpen, Truck, UserCircle,
} from '@phosphor-icons/react'
import './RentalPolicy.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'

/*
 * سياسة الاستئجار: مطابقة لقواعد النظام الحالية بالضبط (ما في تأمين أو غرامات تأخير بالنظام، فما منذكرهم).
 * أي تعديل بقواعد السيرفر لازم ينعكس هون.
 */
interface Section {
  id: string
  icon: ReactNode
  title: string
  body: ReactNode
}

type T = (ar: string, en: string) => string

const getSections = (t: T): Section[] => [
  {
    id: 'duration',
    icon: <CalendarCheck weight="duotone" />,
    title: t('مدة الإيجار', 'Rental period'),
    body: (
      <ul>
        <li>
          {t('فيك تستأجر اللعبة من ', 'You can rent a game for anywhere from ')}
          <b>{t('يوم واحد', '1 day')}</b>
          {t(' لحد ', ' up to ')}
          <b>{t('30 يوم', '30 days')}</b>.
        </li>
        <li>
          {t(
            'كل لعبة بالسلة إلها مدتها الخاصة، فيك تستأجر لعبة لـ 3 أيام وغيرها لأسبوع بنفس الطلب.',
            'Each game in your cart has its own rental period, so you can rent one for 3 days and another for a week in the same order.',
          )}
        </li>
        <li>
          {t('عدّ أيام الإيجار بيبلّش ', 'The rental clock starts ')}
          <b>{t('من يوم ما توصلك اللعبة', 'the day the game reaches you')}</b>
          {t('، مش من يوم ما تطلبها.', ', not the day you order it.')}
        </li>
      </ul>
    ),
  },
  {
    id: 'price',
    icon: <Coins weight="duotone" />,
    title: t('حساب السعر', 'How pricing works'),
    body: (
      <>
        <p className="rp-formula">
          {t('سعر الإيجار = ', 'Rental price = ')}
          <b>{t('سعر اليوم', 'daily price')}</b> × <b>{t('عدد الأيام', 'number of days')}</b> ×{' '}
          <b>{t('عدد النسخ', 'number of copies')}</b>
        </p>
        <p>
          {t('مثال: لعبة سعر يومها 2 ل.س، لـ 3 أيام، نسختين = ', 'Example: a game at 2 SYP/day, for 3 days, 2 copies = ')}
          <b>{t('12 ل.س', '12 SYP')}</b>.
        </p>
        <p>
          {t(
            'الأسعار بالليرة السورية، والمجموع النهائي بيبيّن بالسلة قبل ما تأكّد الطلب.',
            "Prices are in Syrian pounds, and you'll see the final total in your cart before you confirm your order.",
          )}
        </p>
      </>
    ),
  },
  {
    id: 'order',
    icon: <Package weight="duotone" />,
    title: t('حدود الطلب', 'Order limits'),
    body: (
      <ul>
        <li>
          {t('الطلب الواحد فيه لحد ', 'Each order can include up to ')}
          <b>{t('7 ألعاب مختلفة', '7 different games')}</b>
          {t(
            '، وكل لعبة بالكمية اللي بدك ياها حسب المتوفر بالمخزون.',
            ', each in whatever quantity you want, depending on stock.',
          )}
        </li>
        <li>
          {t('طلبات الإيجار والشراء ', 'Rental and purchase orders ')}
          <b>{t('بينبعتوا منفصلين', 'are sent separately')}</b>
          {t(
            ': إذا بالسلة في إيجار وشراء، بيطلعوا طلبين.',
            ': if your cart has both rentals and purchases, they become two orders.',
          )}
        </li>
        <li>{t('لازم تكون مسجّل دخول بحساب زبون لتبعت الطلب.', 'You need to be signed in with a customer account to place an order.')}</li>
      </ul>
    ),
  },
  {
    id: 'coupons',
    icon: <Gift weight="duotone" />,
    title: t('كوبونات الخصم', 'Discount coupons'),
    body: (
      <ul>
        <li>
          {t('الكوبونات بتنطبق على ', 'Coupons apply to ')}
          <b>{t('طلبات الإيجار بس', 'rental orders only')}</b>.
        </li>
        <li>
          {t('كل كوبون بيكون مخصص لحسابك، وبينستعمل ', 'Each coupon is tied to your account and can be used ')}
          <b>{t('مرة وحدة', 'once')}</b>
          {t(' ضمن مدة صلاحيته.', ' within its validity period.')}
        </li>
        <li>
          {t(
            'بعض الكوبونات إلها حد أدنى لقيمة الطلب، وفي منها مبلغ ثابت ومنها نسبة.',
            'Some coupons have a minimum order value, and they can be either a fixed amount or a percentage.',
          )}
        </li>
        <li>{t('الخصم ما بيتجاوز قيمة الطلب أبداً.', 'A discount never exceeds the order total.')}</li>
      </ul>
    ),
  },
  {
    id: 'delivery',
    icon: <Truck weight="duotone" />,
    title: t('التوصيل ومراحل الطلب', 'Delivery & order stages'),
    body: (
      <>
        <p>
          {t(
            'بتكتب عنوان التوصيل وقت الطلب (أو بتختار من عناوينك المحفوظة)، وكل لعبة بطلبك بتمشي بهالمراحل:',
            'You enter a delivery address when you order (or pick one of your saved addresses), and each game in your order goes through these stages:',
          )}
        </p>
        <ol className="rp-steps">
          <li>{t('قيد المراجعة', 'Under review')}</li>
          <li>{t('مؤكد', 'Confirmed')}</li>
          <li>{t('قيد التجهيز', 'Being prepared')}</li>
          <li>{t('بالطريق إليك', 'On its way')}</li>
          <li>{t('تم التسليم', 'Delivered')}</li>
          <li>{t('مكتمل', 'Completed')}</li>
        </ol>
        <p>
          {t('بتتابع الحالة من صفحة ', 'Track the status from the ')}
          <Link to="/orders">{t('«طلباتي»', '“My orders”')}</Link>
          {t('.', ' page.')}
        </p>
      </>
    ),
  },
  {
    id: 'return',
    icon: <ClipboardText weight="duotone" />,
    title: t('رجوع اللعبة', 'Returning the game'),
    body: (
      <ul>
        <li>{t('بعد ما تخلص مدة الإيجار بترجع اللعبة لكرت ونرد.', 'When the rental period ends, the game goes back to Kart W Nard.')}</li>
        <li>{t('منفحص اللعبة لما ترجع لنتأكد إنها كاملة وبحالة منيحة.', "We inspect the game when it's back to make sure it's complete and in good shape.")}</li>
        <li>
          {t('بعد الفحص، الإيجار بيصير ', 'After inspection, the rental is marked ')}
          <b>{t('«مكتمل»', '“Completed”')}</b>.
        </li>
        <li>
          {t(
            'رجاءً حافظ على قطع اللعبة وكروتها، لأنو نفس النسخة رح تنبسط فيها لمّة تانية بعدك.',
            'Please take good care of the pieces and cards. The same copy will bring fun to another group after you!',
          )}
        </li>
      </ul>
    ),
  },
  {
    id: 'buy',
    icon: <ShoppingBagOpen weight="duotone" />,
    title: t('الشراء بعد التجربة', 'Buying after trying'),
    body: (
      <ul>
        <li>
          {t('الشراء متاح للعبة بعد ما يكون عندك ', 'You can buy a game once you have ')}
          <b>{t('إيجار مكتمل إلها', 'a completed rental of it')}</b>
          {t(' (يعني استأجرتها، رجعت، وانفحصت).', ' (meaning you rented it, it was returned, and it passed inspection).')}
        </li>
        <li>{t('الهدف إنك تشتري لعبة جرّبتها وحبّيتها.', "The idea is that you buy a game you've tried and loved.")}</li>
        <li>{t('سعر الشراء بيندفع مرة وحدة، واللعبة بتصير إلك.', 'You pay the purchase price once, and the game is yours.')}</li>
      </ul>
    ),
  },
  {
    id: 'account',
    icon: <UserCircle weight="duotone" />,
    title: t('الحساب', 'Your account'),
    body: (
      <ul>
        <li>
          {t('لما تسجّل، منبعتلك كود تأكيد من ', 'When you sign up, we email you a ')}
          <b>{t('6 أرقام', '6-digit')}</b>
          {t(' على إيميلك، صالح لـ ', ' verification code, valid for ')}
          <b>{t('5 دقايق', '5 minutes')}</b>
          {t('، وفيك تطلب كود جديد.', ', and you can request a new one.')}
        </li>
        <li>{t('ما فيك تسجّل دخول قبل ما تأكد الإيميل.', "You can't sign in until you verify your email.")}</li>
        <li>{t('حسابات الإدارة ما بتقدر تبعت طلبات، الطلبات للزبائن بس.', "Admin accounts can't place orders; ordering is for customers only.")}</li>
      </ul>
    ),
  },
]

export default function RentalPolicy() {
  const { t } = usePreferences()
  usePageMeta(
    t('سياسة الاستئجار', 'Rental policy'),
    t(
      'كل شي عن مدة الإيجار، حساب السعر، الكوبونات، التوصيل، رجوع اللعبة والشراء بعد التجربة.',
      'Everything about rental periods, pricing, coupons, delivery, returns, and buying after you try.',
    ),
  )
  const sections = useMemo(() => getSections(t), [t])
  const [active, setActive] = useState(sections[0].id)


  // تمييز القسم الحالي بالفهرس الجانبي حسب التمرير
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-90px 0px -60% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [sections])

  return (
    <main className="rp container">
      <header className="rp-head">
        <span className="rp-eyebrow">
          <ShieldCheck size={14} weight="fill" aria-hidden="true" />
          {t('شفافية كاملة', 'Full transparency')}
        </span>
        <h1>{t('سياسة الاستئجار', 'Rental policy')}</h1>
        <p>
          {t(
            'كل شي لازم تعرفه عن الإيجار والشراء والتوصيل، بكلام واضح وبدون تفاصيل مخبّاية.',
            'Everything you need to know about renting, buying, and delivery, in plain words with no hidden fine print.',
          )}
        </p>
      </header>

      <div className="rp-layout">
        <nav className="rp-toc" aria-label={t('محتويات الصفحة', 'Page contents')}>
          <b>{t('بهالصفحة', 'On this page')}</b>
          <ul>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className={active === s.id ? 'is-active' : ''} aria-current={active === s.id ? 'true' : undefined}>
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="rp-content">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="rp-section" aria-labelledby={`${s.id}-t`}>
              <span className="rp-icon" aria-hidden="true">
                {s.icon}
              </span>
              <div>
                <h2 id={`${s.id}-t`}>{s.title}</h2>
                {s.body}
              </div>
            </section>
          ))}

          <aside className="rp-help">
            <p>
              {t('عندك سؤال ما لقيت جوابه؟ شوف ', "Got a question we didn't answer? Check ")}
              <Link to="/about">{t('«كيف تشتغل؟»', '“How it works”')}</Link>
              {t(' أو تواصل معنا على', ' or reach us at')}{' '}
              <a href="mailto:salam@kartwnard.sy" dir="ltr">
                salam@kartwnard.sy
              </a>
            </p>
            <Link className="primary-btn" to="/games">
              {t('تصفّح الألعاب', 'Browse games')}
              <ArrowLeft size={16} aria-hidden="true" className="dir-flip" />
            </Link>
          </aside>
        </div>
      </div>
    </main>
  )
}
