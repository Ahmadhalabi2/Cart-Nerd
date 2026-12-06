import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUUpLeft, Coins, CreditCard, Gift, ShieldCheck, ShoppingBag, Truck, WarningCircle } from '@phosphor-icons/react'
import '../RentalPolicy/RentalPolicy.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'


interface Section {
  id: string
  icon: ReactNode
  title: string
  body: ReactNode
}

type T = (ar: string, en: string) => string

const getSections = (t: T): Section[] => [
  {
    id: 'overview',
    icon: <ShoppingBag weight="duotone" />,
    title: t('ما اللي بتشتريه', "What you're buying"),
    body: (
      <ul>
        <li>{t('الشراء يعني إنك بتصير مالك اللعبة بشكل كامل بعد وصولها لعندك.', 'Purchasing means you become the full owner of the game once it is delivered to you.')}</li>
        <li>{t('الألعاب المباعة ', 'Games sold are ')} <b>{t('جديدة أو بحالة ممتازة', 'new or in excellent condition')}</b>{t(' وموثّقة قبل الإرسال.', ' and verified before shipping.')}</li>
        <li>{t('كل لعبة بيكون فيها وصف حالتها (جديدة / مستعملة بعناية) بصفحة التفاصيل.', "Each game's condition (new / carefully used) is listed on its details page.")}</li>
      </ul>
    ),
  },
  {
    id: 'pricing',
    icon: <Coins weight="duotone" />,
    title: t('الأسعار والدفع', 'Pricing & payment'),
    body: (
      <>
        <p className="rp-formula">
          {t('سعر الشراء = ', 'Purchase price = ')}
          <b>{t('سعر اللعبة', 'game price')}</b> × <b>{t('عدد النسخ', 'number of copies')}</b>
        </p>
        <ul>
          <li>{t('الأسعار بالليرة السورية وثابتة وقت الطلب.', 'Prices are in Syrian pounds and locked at the time of order.')}</li>
          <li>{t('طلبات الشراء والإيجار ', 'Purchase and rental orders ')} <b>{t('بتنبعت منفصلين', 'are sent separately')}</b>{t(' إذا كانوا بنفس السلة.', " if they're in the same cart.")}</li>
          <li>{t('الدفع عند الاستلام بالنقد.', 'Payment is cash on delivery.')}</li>
        </ul>
      </>
    ),
  },
  {
    id: 'delivery',
    icon: <Truck weight="duotone" />,
    title: t('التوصيل والاستلام', 'Delivery & receipt'),
    body: (
      <ul>
        <li>{t('التوصيل ضمن دمشق والمناطق المجاورة حسب الجدول الأسبوعي.', 'Delivery within Damascus and surrounding areas per the weekly schedule.')}</li>
        <li>{t('بتوصلك رسالة تأكيد قبل موعد التوصيل بـ 24 ساعة.', "You'll receive a confirmation message 24 hours before delivery.")}</li>
        <li>{t('عند الاستلام تحقق من محتوى الصندوق قبل إتمام الدفع.', 'Upon receipt, verify the box contents before completing payment.')}</li>
        <li>{t('في حال الغياب عن العنوان، بنتواصل معك لترتيب موعد بديل.', "If you're not at the address, we'll contact you to arrange an alternative time.")}</li>
      </ul>
    ),
  },
  {
    id: 'returns',
    icon: <ArrowUUpLeft weight="duotone" />,
    title: t('الاستبدال والإرجاع', 'Exchange & returns'),
    body: (
      <ul>
        <li>
          {t('فيك تطلب استبدال خلال ', 'You can request an exchange within ')}
          <b>{t('48 ساعة من الاستلام', '48 hours of receipt')}</b>
          {t(' إذا كانت اللعبة ناقصة قطع أو فيها عيب مصنعي.', ' if the game has missing pieces or a manufacturing defect.')}
        </li>
        <li>{t('الألعاب المفتوحة والمستخدمة ', 'Opened and used games ')} <b>{t('ما بترجع', 'cannot be returned')}</b>{t(' إلا إذا في عيب واضح.', ' unless there is a clear defect.')}</li>
        <li>{t('تواصل معنا عبر الإيميل أو الواتساب مع صور واضحة للمشكلة.', 'Contact us by email or WhatsApp with clear photos of the issue.')}</li>
      </ul>
    ),
  },
  {
    id: 'coupons',
    icon: <Gift weight="duotone" />,
    title: t('العروض والكوبونات', 'Offers & coupons'),
    body: (
      <ul>
        <li>{t('الكوبونات بتنطبق على ', 'Coupons apply to ')} <b>{t('طلبات الإيجار فقط', 'rental orders only')}</b>{t(' وما بتشتغل على طلبات الشراء.', ' and do not apply to purchase orders.')}</li>
        <li>{t('العروض الموسمية والخصومات بتبيّن بوضوح على صفحة كل لعبة.', "Seasonal offers and discounts are clearly shown on each game's page.")}</li>
        <li>{t('الألعاب المخفّضة ', 'Discounted games ')} <b>{t('ما بترجع ولا بتستبدل', 'cannot be returned or exchanged')}</b>{t(' ما لم يكن فيها عيب.', ' unless defective.')}</li>
      </ul>
    ),
  },
  {
    id: 'purchase-after-rental',
    icon: <CreditCard weight="duotone" />,
    title: t('الشراء بعد الإيجار', 'Buy after rental'),
    body: (
      <ul>
        <li>
          {t('إذا استأجرت لعبة وعجبتك، فيك تطلب شراءها بـ ', 'If you rented a game and loved it, you can buy it at a ')}
          <b>{t('سعر مخفّض يطرح منه ما دفعته بالإيجار', 'discounted price with rental fees deducted')}</b>.
        </li>
        <li>{t('هالميزة بتنطبق على الألعاب المتوفرة للبيع فقط وحسب حالتها.', 'This applies only to games available for sale and subject to their condition.')}</li>
        <li>{t('تواصل مع فريقنا خلال فترة الإيجار لترتيب الشراء.', 'Contact our team during the rental period to arrange the purchase.')}</li>
      </ul>
    ),
  },
  {
    id: 'warranty',
    icon: <ShieldCheck weight="duotone" />,
    title: t('ضمان الجودة', 'Quality guarantee'),
    body: (
      <ul>
        <li>{t('كل لعبة بتمر بفحص كامل للقطع والمحتوى قبل الشحن.', 'Every game goes through a full piece-and-content inspection before shipping.')}</li>
        <li>{t('في حال وصول لعبة ناقصة أو تالفة، ', 'If a game arrives missing pieces or damaged, ')} <b>{t('بنستبدلها كاملاً على حسابنا', "we'll replace it entirely at our expense")}</b>.</li>
        <li>{t('الضمان يغطي عيوب التصنيع فقط وما يغطي الكسر والضياع من عند الزبون.', "The warranty covers manufacturing defects only, not breakage or loss on the customer's end.")}</li>
      </ul>
    ),
  },
  {
    id: 'notes',
    icon: <WarningCircle weight="duotone" />,
    title: t('ملاحظات مهمة', 'Important notes'),
    body: (
      <ul>
        <li>{t('لازم تكون مسجّل دخول بحساب زبون لإتمام أي طلب شراء.', 'You must be signed in with a customer account to complete any purchase.')}</li>
        <li>
          {t('الطلب الواحد فيه لحد ', 'Each order can include up to ')}
          <b>{t('7 ألعاب مختلفة', '7 different games')}</b>.
        </li>
        <li>{t('الأسعار والمخزون بيتغيروا، والطلب بيثبّت السعر وقت الإرسال.', 'Prices and stock change; your order locks in the price at time of submission.')}</li>
        <li>
          {t('أي استفسار ', 'For any inquiry ')}
          <a href="mailto:salam@kartwnard.sy" dir="ltr">salam@kartwnard.sy</a>
          {t(' أو عبر الواتساب.', ' or via WhatsApp.')}
        </li>
      </ul>
    ),
  },
]

export default function PurchasePolicy() {
  const { t } = usePreferences()
  usePageMeta(
    t('سياسة الشراء', 'Purchase policy'),
    t('كل شي لازم تعرفه قبل ما تشتري لعبة من كرت ونرد.', 'Everything you need to know before buying a game from Kart W Nard.'),
  )

  const sections = useMemo(() => getSections(t), [t])
  const [active, setActive] = useState(sections[0].id)

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.find((e) => e.isIntersecting)
        if (vis) setActive(vis.target.id)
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
        <h1>{t('سياسة الشراء', 'Purchase policy')}</h1>
        <p>
          {t(
            'كل شي لازم تعرفه قبل ما تشتري لعبة، بكلام واضح وبدون تفاصيل مخبّاية.',
            'Everything you need to know before buying a game, in plain words with no hidden fine print.',
          )}
        </p>
      </header>

      <div className="rp-layout">
        <nav className="rp-toc" aria-label={t('محتويات الصفحة', 'Page contents')}>
          <b>{t('بهالصفحة', 'On this page')}</b>
          <ul>
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className={active === s.id ? 'is-active' : ''}
                  aria-current={active === s.id ? 'true' : undefined}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="rp-content">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="rp-section" aria-labelledby={`${s.id}-t`}>
              <span className="rp-icon" aria-hidden="true">{s.icon}</span>
              <div>
                <h2 id={`${s.id}-t`}>{s.title}</h2>
                {s.body}
              </div>
            </section>
          ))}

          <aside className="rp-help">
            <p>
              {t('عندك سؤال ما لقيت جوابه؟ شوف ', "Got a question we didn't answer? Check ")}
              <Link to="/rental-policy">{t('«سياسة الاستئجار»', '"Rental policy"')}</Link>
              {t(' أو تواصل معنا على', ' or reach us at')}{' '}
              <a href="mailto:salam@kartwnard.sy" dir="ltr">salam@kartwnard.sy</a>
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
