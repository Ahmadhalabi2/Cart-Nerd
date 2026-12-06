import { Link } from 'react-router-dom'
import { usePreferences } from '../../context/PreferencesContext'
import { usePageMeta } from '../../lib/usePageMeta'
import { Users, Heart, Target, Star, DiceFive } from '@phosphor-icons/react'
import kareemImg from '../../assets/images/kareem.svg'
import reemImg from '../../assets/images/reem.svg'
import team2Img from '../../assets/images/team-2.jpg'
import team3Img from '../../assets/images/team-3.jpg'
import team4Img from '../../assets/images/team-4.jpg'
import './About.css'

export default function About() {
  const { t } = usePreferences()
  usePageMeta(
    t('عن كرت ونرد', 'About Kart W Nard'),
    t('تعرف على قصتنا، رؤيتنا، والفريق الذي يعمل على جعل تجربة الألعاب الجماعية أفضل', 'Learn about our story, vision, and the team making board games more accessible')
  )

  const values = [
    {
      Icon: Users,
      title: t('المجتمع', 'Community'),
      text: t('نبني مجتمعاً من عشاق الألعاب يتشاركون الشغف والخبرات', 'Building a community of gaming enthusiasts who share passion and experiences'),
    },
    {
      Icon: Heart,
      title: t('المتعة', 'Fun'),
      text: t('نجلب البهجة والضحك إلى كل بيت من خلال ألعاب مميزة', 'Bringing joy and laughter to every home through amazing games'),
    },
    {
      Icon: Target,
      title: t('الإتاحة', 'Accessibility'),
      text: t('نجعل الألعاب متاحة للجميع من خلال خيارات الإيجار والشراء', 'Making games accessible to everyone through rental and purchase options'),
    },
    {
      Icon: Star,
      title: t('الجودة', 'Quality'),
      text: t('نختار كل لعبة بعناية لضمان تجربة استثنائية', 'Carefully selecting every game to ensure an exceptional experience'),
    },
  ]

  const characters = [
    {
      img: kareemImg,
      alt: t('كريم', 'Kareem'),
      name: t('كريم', 'Kareem'),
      role: t('المرشد المرح', 'The Cheerful Guide'),
      desc: t(
        'شخصية مرحة ونشيطة، يحب الألعاب الاستراتيجية والتحديات. دائماً جاهز لمساعدتك في اختيار اللعبة المثالية',
        'A cheerful and energetic character who loves strategic games and challenges. Always ready to help you pick the perfect game',
      ),
    },
    {
      img: reemImg,
      alt: t('ريم', 'Reem'),
      name: t('ريم', 'Reem'),
      role: t('الصديقة الذكية', 'The Smart Friend'),
      desc: t(
        'شخصية ذكية وودودة، تحب الألعاب العائلية والاجتماعية. تعرف كيف تجعل كل لحظة لعب مميزة',
        'A smart and friendly character who loves family and social games. Knows how to make every gaming moment special',
      ),
    },
  ]

  return (
    <div className="about-page">
      {/* ══ الهيرو ══ */}
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero-content">
          <div className="about-hero-badge">
            <Star size={18} weight="fill" aria-hidden="true" />
            <span>{t('من نحن', 'Who We Are')}</span>
          </div>
          <h1 id="about-title" className="about-hero-title">
            {t('جوز مش فرد', 'Together, Not Alone')}
          </h1>
          <p className="about-hero-subtitle">
            {t(
              'منصة رائدة لإيجار وشراء ألعاب الطاولة في سوريا، نجمع العائلات والأصدقاء حول تجارب لعب لا تُنسى',
              "Syria's leading platform for renting and buying board games, bringing families and friends together for unforgettable gaming experiences",
            )}
          </p>
          <div className="about-hero-actions">
            <Link to="/games" className="about-btn about-btn--gold">
              {t('تصفح الألعاب', 'Browse Games')}
            </Link>
            <Link to="/cafes" className="about-btn about-btn--ghost">
              {t('اكتشف المقاهي', 'Discover Cafés')}
            </Link>
          </div>
        </div>

        <div className="about-hero-characters">
          <div className="about-hero-duo">
            {/* ديكور النص بين كريم وريم */}
            <div className="about-hero-center" aria-hidden="true">
              <DiceFive size={44} weight="duotone" className="about-center-icon" />
              <p className="about-center-text">
                {t(' العب • اضحك • شارك •', 'Play • Laugh • Share •')}
              </p>
              <span className="about-center-line" />
            </div>
            <img src={kareemImg} alt={t('كريم', 'Kareem')} className="about-hero-character" />
            <img src={reemImg} alt={t('ريم', 'Reem')} className="about-hero-character" />
          </div>
        </div>
      </section>

      {/* ══ قصتنا ══ */}
      <section className="about-section about-story" aria-labelledby="about-story-title">
        <header className="about-head">
          <span className="about-section-label">{t('قصتنا', 'Our Story')}</span>
          <h2 id="about-story-title">{t('كيف بدأت الحكاية؟', 'How It All Started')}</h2>
        </header>
        <div className="about-story-text">
          <p>
            {t(
              'بدأت "كرت ونرد" من فكرة بسيطة: كيف نجعل الألعاب الجماعية متاحة للجميع؟ في عالم أصبحت فيه الشاشات تسيطر على أوقاتنا، أردنا إعادة البهجة والتواصل الحقيقي إلى حياة الناس.',
              'Kart W Nard started from a simple idea: how can we make board games accessible to everyone? In a world dominated by screens, we wanted to bring back joy and real human connection.',
            )}
          </p>
          <p>
            {t(
              'من خلال منصتنا، يمكنك استئجار أو شراء مئات الألعاب، زيارة مقاهي الألعاب، والانضمام إلى مجتمع متنامٍ من عشاق الألعاب في سوريا.',
              'Through our platform, you can rent or buy hundreds of games, visit gaming cafes, and join a growing community of board game enthusiasts in Syria.',
            )}
          </p>
        </div>
      </section>

      {/* ══ الشخصيات ══ */}
      <section className="about-section about-characters" aria-labelledby="about-chars-title">
        <header className="about-head">
          <span className="about-section-label">{t('شخصياتنا', 'Our Characters')}</span>
          <h2 id="about-chars-title">{t('تعرف على كريم وريم', 'Meet Kareem & Reem')}</h2>
          <p className="about-section-desc">
            {t(
              'كريم وريم هما رفاق رحلتك في عالم الألعاب، دائماً موجودين لمساعدتك في اختيار اللعبة المناسبة',
              'Kareem and Reem are your companions in the world of gaming, always here to help you choose the perfect game',
            )}
          </p>
        </header>

        <div className="about-characters-grid">
          {characters.map((c) => (
            <article key={c.name} className="about-character-card">
              <div className="about-character-img">
                <img width={600} height={400} src={c.img} alt={c.alt} loading="lazy" />
              </div>
              <div className="about-character-info">
                <h3>{c.name}</h3>
                <p className="about-character-role">{c.role}</p>
                <p className="about-character-desc">{c.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ══ القيم ══ */}
      <section className="about-section about-values" aria-labelledby="about-values-title">
        <header className="about-head">
          <span className="about-section-label">{t('قيمنا', 'Our Values')}</span>
          <h2 id="about-values-title">{t('ما نؤمن به', 'What We Believe In')}</h2>
        </header>

        <div className="about-values-grid">
          {values.map(({ Icon, title, text }) => (
            <article key={title} className="about-value-card">
              <div className="about-value-icon">
                <Icon size={28} weight="duotone" aria-hidden="true" />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ══ الفريق ══ */}
      <section className="about-section about-team" aria-labelledby="about-team-title">
        <header className="about-head">
          <span className="about-section-label">{t('فريقنا', 'Our Team')}</span>
          <h2 id="about-team-title">{t('الوجوه خلف كرت ونرد', 'The Faces Behind Kart W Nard')}</h2>
          <p className="about-section-desc">
            {t('فريق شغوف يعمل على جعل تجربتك أفضل كل يوم', 'A passionate team working to make your experience better every day')}
          </p>
        </header>

        <div className="about-team-gallery">
          <figure className="about-team-photo">
            <img width={800} height={600} src={team2Img} alt={t('كريم وريم مع الفريق', 'Kareem and Reem with the team')} loading="lazy" />
          </figure>
          <figure className="about-team-photo">
            <img width={800} height={600} src={team4Img} alt={t('جلسة لعب', 'Gaming session')} loading="lazy" />
          </figure>
          <figure className="about-team-photo">
            <img width={800} height={600} src={team3Img} alt={t('اجتماع الفريق', 'Team meeting')} loading="lazy" />
          </figure>
        </div>
      </section>

      {/* ══ CTA ══ */}
      <section className="about-cta" aria-labelledby="about-cta-title">
        <div className="about-cta-content">
          <h2 id="about-cta-title">{t('جاهز للانضمام إلينا؟', 'Ready to Join Us?')}</h2>
          <p>{t('ابدأ رحلتك في عالم الألعاب الجماعية اليوم', 'Start your board gaming journey today')}</p>
          <div className="about-cta-buttons">
            <Link to="/games" className="about-cta-btn about-cta-btn--primary">
              {t('تصفح الألعاب', 'Browse Games')}
            </Link>
            <Link to="/cafes" className="about-cta-btn about-cta-btn--secondary">
              {t('اكتشف المقاهي', 'Discover Cafés')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}