
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, Balloon, Clock, Coffee, Confetti, DiceFive, MapPin, Robot, RocketLaunch, ShoppingBagOpen, Sparkle,
  Trophy, Truck, UsersFour, UsersThree,
} from '@phosphor-icons/react'

import StepsJourney, { type JourneyStep } from '../../components/StepsJourney/StepsJourney'
import TestimonialsCarousel from '../../components/TestimonialsCarousel/TestimonialsCarousel'
import GamesCarousel, { type GameItem } from '../../components/GamesCarousel/GamesCarousel'
import TypesCarousel, { type TypeItem } from '../../components/TypesCarousel/TypesCarousel'
import CafesCarousel, { type CafeItem } from '../../components/CafesCarousel/CafesCarousel'
import AddToCartPopup from '../../components/AddToCartPopup/AddToCartPopup'
import { categoryVisual } from '../../lib/categoryIcons'

// ── الصور الرئيسية ──
import heroImg from '../../assets/images/group.svg'

// ── قطع اللعب العائمة (ديكور) ──
import FloatingPieces, { type Piece } from '../../components/FloatingPieces/FloatingPieces'
import pcKing from '../../assets/images/pieces/king.webp'
import pcKnight from '../../assets/images/pieces/knight.webp'
import pcBishop from '../../assets/images/pieces/bishop.webp'
import pcRook from '../../assets/images/pieces/rook.webp'
import pcPawnGold from '../../assets/images/pieces/pawngold.webp'
import pcPawnWhite from '../../assets/images/pieces/pawnwhite.webp'
import pcDiamond from '../../assets/images/pieces/diamond.webp'
import pcHeart from '../../assets/images/pieces/heart.webp'
import pcSpade from '../../assets/images/pieces/spade.webp'
import pcClub from '../../assets/images/pieces/club.webp'
import pcCards from '../../assets/images/pieces/cards.webp'
import pcFlag from '../../assets/images/pieces/flag.webp'
import pcMeeple from '../../assets/images/pieces/meeple.webp'
import pcPuzzle from '../../assets/images/pieces/puzzle.webp'
import pcDie from '../../assets/images/pieces/die.webp'

/*
 * توزيع القطع: كل قسم إله "ثيم"، والقطع على الأطراف (برّا عمود المحتوى)،
 * بأعماق مختلفة (قريب/بعيد) فبيطلع إحساس طبقات بدل ديكور مبعثر.
 * x/y نسب مئوية من القسم، x من بداية السطر.
 */
// mx/my = مكان القطعة على الموبايل (≤640px). انزاحت شوي لبرّا ولتحت لما كبرت صورة العيلة،
// لتضل العيلة بعيدة عنها ~10px، والفيل ما يقعد على زر «محتار؟» (Home.css → صورة العيلة)
const HERO_PIECES: Piece[] = [
  { src: pcKnight, x: 8, y: 18, size: 132, depth: 0.05, rotate: -10, mx: 4, my: 89 },
  { src: pcKing, x: 91, y: 15, size: 118, depth: 0.12, rotate: 9, mx: 95, my: 89 },
  { src: pcDie, x: 21, y: 34, size: 62, depth: 0.7, rotate: 16, desktopOnly: true },
  { src: pcFlag, x: 79, y: 36, size: 66, depth: 0.55, rotate: -8, desktopOnly: true },
  { src: pcPawnGold, x: 13, y: 63, size: 78, depth: 0.35, rotate: 7, mx: 8.5, my: 73 },
  { src: pcBishop, x: 87, y: 60, size: 92, depth: 0.28, rotate: -7, mx: 93, my: 72 },
  { src: pcCards, x: 4, y: 86, size: 92, depth: 0.2, rotate: -14, desktopOnly: true },
  { src: pcPawnWhite, x: 95, y: 86, size: 60, depth: 0.75, rotate: 10, desktopOnly: true },
]

/** الأسباب: الرموز الأربعة للشدّة بالزوايا */
const REASON_PIECES: Piece[] = [
  { src: pcDiamond, x: 4, y: 16, size: 86, depth: 0.3, rotate: -12, mx: 90, my: 3.5 },
  { src: pcHeart, x: 95, y: 20, size: 70, depth: 0.45, rotate: 14, mx: 9, my: 3 },
  { src: pcSpade, x: 7, y: 84, size: 64, depth: 0.6, rotate: 10, desktopOnly: true },
  { src: pcClub, x: 93, y: 80, size: 78, depth: 0.2, rotate: -10, desktopOnly: true },
]

/** شو جوّك اليوم: قطع الألعاب الحديثة */
const TYPE_PIECES: Piece[] = [
  { src: pcPuzzle, x: 6, y: 14, size: 78, depth: 0.25, rotate: -14 },
  { src: pcMeeple, x: 94, y: 13, size: 74, depth: 0.3, rotate: 12 },
  { src: pcCards, x: 4, y: 82, size: 86, depth: 0.5, rotate: 10, desktopOnly: true },
  { src: pcDie, x: 95, y: 84, size: 58, depth: 0.65, rotate: -18, desktopOnly: true },
]

/** الألعاب: قطعتين بعاد بس (الكاروسيل هو البطل) */
const GAMES_PIECES: Piece[] = [
  { src: pcRook, x: 3, y: 20, size: 84, depth: 0.6, rotate: -8, desktopOnly: true },
  { src: pcHeart, x: 97, y: 76, size: 56, depth: 0.7, rotate: 12, desktopOnly: true },
]

const PLACES_PIECES: Piece[] = [
  { src: pcClub, x: 5, y: 72, size: 62, depth: 0.6, rotate: -12, desktopOnly: true },
  { src: pcFlag, x: 95, y: 22, size: 60, depth: 0.55, rotate: 8, desktopOnly: true },
]

const ASSISTANT_PIECES: Piece[] = [
  { src: pcDie, x: 4, y: 18, size: 64, depth: 0.1, rotate: -12 },
  { src: pcMeeple, x: 96, y: 82, size: 58, depth: 0.2, rotate: 14, my: 95 },
]

/** الخطوات: باقي قطع الشطرنج */
const STEPS_PIECES: Piece[] = [
  { src: pcBishop, x: 4, y: 18, size: 80, depth: 0.35, rotate: -8 },
  { src: pcRook, x: 95, y: 22, size: 76, depth: 0.45, rotate: 10 },
  { src: pcPawnGold, x: 94, y: 82, size: 56, depth: 0.7, rotate: -6, desktopOnly: true },
]

const CTA_PIECES: Piece[] = [
  { src: pcKnight, x: 14, y: 42, size: 104, depth: 0.15, rotate: -12, mx: 9, my: 10 },
  { src: pcKing, x: 86, y: 40, size: 96, depth: 0.2, rotate: 10, mx: 91, my: 10 },
  { src: pcDiamond, x: 30, y: 82, size: 46, depth: 0.7, rotate: 18, desktopOnly: true },
  { src: pcSpade, x: 70, y: 18, size: 44, depth: 0.75, rotate: -14, desktopOnly: true },
]

import { CafeGridSkeleton, CarouselSkeleton, TypesSkeleton } from '../../components/ui/Skeleton'
import { useShopActions } from '../../lib/useShopActions'
import { cafesApi } from '../../lib/endpoints'
import { availability, durationLabel, formatPrice, gameImage, normalizeArabic, playersLabel } from '../../lib/format'
import type { GameListItem, OrderType, TopRatedGame } from '../../lib/types';import { useAsync } from '../../lib/useAsync'
import { cafeHours } from '../Cafes/Cafes'
import { loadCatalog } from '../Games/Games'

import './Home.css'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'

const CAROUSEL_SIZE = 6

type T = (ar: string, en: string) => string

/** تحويل لعبة من الـ API لبطاقة الكاروسيل */
function toCarouselItem(g: GameListItem, t: T, rating?: TopRatedGame): GameItem {
  return {
    id: g.id,
    icon: '🎲',
    image: gameImage(g.primary_image_url),
    title: g.name,
    tag: rating
      ? t(`${rating.rating_count} تقييم`, `${rating.rating_count} ${Number(rating.rating_count) === 1 ? 'rating' : 'ratings'}`)
      : t('جرّبها', 'Try it'),
    players: playersLabel(g.min_players, g.max_players),
    time: durationLabel(g.play_duration_minutes),
    age: `+${g.min_age}`,
    buy: formatPrice(g.purchase_price),
    rent: `${formatPrice(g.rental_price_per_day)}/${t('يوم', 'day')}`,
    desc: g.description,
    rating: rating ? Number(rating.rating_avg).toFixed(1) : undefined,
    available: availability(g).available,
  }
}

const getReasons = (t: T) => [
  {
    icon: <Balloon weight="duotone" />,
    title: t('ألعاب الأطفال', 'Kids’ games'),
    text: t(
      'وقت ممتع وتعلّم بطريقة مسلية بعيداً عن الشاشات، بتنمّي الذكاء والتركيز.',
      'Fun, screen-free time and playful learning that builds smarts and focus.',
    ),
    tone: 'yellow',
  },
  {
    icon: <UsersThree weight="duotone" />,
    title: t('لمة الأصحاب والعيلة', 'Friends & family get-togethers'),
    text: t(
      'خلّي كل قعدة إلها حكاية وضحك وحماس وتحديات ما بتخلص للساعات.',
      'Turn every hangout into a story, with laughs, excitement and challenges that go on for hours.',
    ),
    tone: 'orange',
  },
  {
    icon: <Confetti weight="duotone" />,
    title: t('منظمي الحفلات', 'Party planners'),
    text: t(
      'أفكار تفاعلية تخلّي مناسبتك غير وتكسر الجليد بين الضيوف من أول دقيقة.',
      'Interactive ideas that make your event stand out and break the ice from the very first minute.',
    ),
    tone: 'purple',
  },
  {
    icon: <Coffee weight="duotone" />,
    title: t('المقاهي', 'Cafés'),
    text: t(
      'ضيف تجربة جديدة على قعدتك وخلّي طاولات القهوة تنبض بالحماس والتفاعل.',
      'Add something new to your space and bring your coffee tables to life with fun and buzz.',
    ),
    tone: 'blue',
  },
]

// وصف تسويقي مخصص لبعض التصنيفات (حسب الاسم بعد التوحيد)؛ الباقي بياخد وصفه من السيرفر
const getCategoryCopy = (t: T): Record<string, string> => ({
  [normalizeArabic('استراتيجية')]: t(
    'خطط بذكاء وخلي كل حركة محسوبة. بناء حضارات، ومفاوضات حماسية.',
    'Plan smart and make every move count. Build civilizations and strike heated deals.',
  ),
  [normalizeArabic('ألغاز')]: t(
    'فك شفرات، اختبر ذكاءك وتحدّى أصحابك بتحديات تشغّل الذهن.',
    'Crack codes, test your wits and challenge your friends with brain-teasing puzzles.',
  ),
  [normalizeArabic('أطفال')]: t(
    'ألعاب آمنة ومسلية بتنمّي المهارة والذكاء مع جو مرح.',
    'Safe, fun games that build skills and smarts in a cheerful vibe.',
  ),
  [normalizeArabic('حفلات ولمات')]: t(
    'ضحك ومنافسة، أسئلة وتحديات بتجمع كل الأصحاب ما بتُنسى.',
    'Laughs, competition, questions and challenges that bring everyone together. Unforgettable.',
  ),
})

const getSteps = (t: T): JourneyStep[] => [
  {
    icon: <DiceFive weight="duotone" />,
    title: t('اختار لعبتك', 'Pick your game'),
    desc: t(
      'تصفح مكتبتنا أو جرّب اختيار «محتار» لنلاقي اللعبة الأنسب لجوّكم.',
      'Browse our library or try the “Not sure?” quiz to find the perfect game for your crowd.',
    ),
  },
  {
    icon: <UsersFour weight="duotone" />,
    title: t('جهّز اللمة', 'Gather the crew'),
    desc: t('حدد عدد اللاعبين والوقت المناسب واجمع أصحابك.', 'Set the number of players and a good time, then round up your friends.'),
  },
  {
    icon: <Truck weight="duotone" />,
    title: t('استلم لعبتك', 'Get your game'),
    desc: t(
      'اكتب عنوانك ولعبتك بتوصلك لحد الباب، وتابعها خطوة بخطوة.',
      'Enter your address and your game comes right to your door. Track it every step of the way.',
    ),
  },
  {
    icon: <Trophy weight="duotone" />,
    title: t('ابدأ اللعب', 'Start playing'),
    desc: t('عيش أجواء التحدي والضحك وخلي اللمة ذكرى حلوة.', 'Enjoy the challenge and the laughs, and make it a night to remember.'),
  },
]

const getTestimonials = (t: T) => [
  {
    name: t('محمد الحمصي', 'Mohammad Al-Homsi'),
    initials: t('مح', 'MH'),
    game: t('الشفرة السرية (كود تيمز)', 'The Secret Code (Codenames)'),
    text: t(
      'استأجرنا اللعبة لعزيمة العيلة وكانت أحلى فقرة بالسّهرة! الترتيب والنظافة ممتازين.',
      'We rented the game for a family dinner and it was the best part of the night! Everything was neat and spotless.',
    ),
  },
  {
    name: t('دانا مراد', 'Dana Mourad'),
    initials: t('دم', 'DM'),
    game: t('مغامرة اللمة السعيدة', 'The Happy Gathering Adventure'),
    text: t(
      'اختيار "محتار" ساعدنا نلاقي لعبة مناسبة لكل الموجودين، والسهرة كانت غير شكل.',
      'The "Not sure?" quiz helped us find a game that worked for everyone, and the night was something else.',
    ),
  },
  {
    name: t('سارة أحمد', 'Sara Ahmad'),
    initials: t('سأ', 'SA'),
    game: t('تحدّي الأصدقاء', 'Friends Challenge'),
    text: t(
      'صار عنا مكان نلاقي فيه أفكار ألعاب جديدة ونرتب للمة الأصحاب بسهولة وبسعر خاص!',
      'Now we have a place to find new game ideas and plan hangouts with friends easily, at a great price!',
    ),
  },
  {
    name: t('نور علي', 'Nour Ali'),
    initials: t('نع', 'NA'),
    game: t('مين أنا؟', 'Who Am I?'),
    text: t(
      'كل مرة بنجرب لعبة جديدة مع الرفقة عبر كرت ونرد. فعلاً اللمة صارت أحلى وأحلى!',
      'Every time, we try a new game with the gang through Kart W Nard. Our get-togethers keep getting better!',
    ),
  },
]

export default function Home() {
  const { t } = usePreferences()
  usePageMeta(
    undefined,
    t(
      'كرت ونرد: منصة سورية لتأجير وشراء ألعاب الطاولة. جرّب اللعبة بالإيجار، وامتلك اللي بتحبه، مع توصيل لعنوانك.',
      'Kart W Nard: a Syrian platform for renting and buying board games. Try a game by renting it, own the ones you love, with delivery to your door.',
    ),
  )
  const reasons = useMemo(() => getReasons(t), [t])
  const steps = useMemo(() => getSteps(t), [t])
  const testimonials = useMemo(() => getTestimonials(t), [t])
  const { isFavorite, toggleFavoriteWithToast } = useShopActions()
  const catalog = useAsync(() => loadCatalog(), [])
  const cafes = useAsync((signal) => cafesApi.list(signal), [])

  // البوب آب: نحفظ اللعبة والـ mode اللي اتضغط
  const [popup, setPopup] = useState<{ game: GameListItem; mode: OrderType } | null>(null)

  const findGame = (item: GameItem) => catalog.data?.games.find((g) => g.id === item.id)
  const handleAdd = (mode: OrderType) => (item: GameItem) => {
    const game = findGame(item)
    if (game) setPopup({ game, mode })
  }
  // الأعلى تقييماً أولاً، وبعدها نكمّل بأي ألعاب متاحة
  const carouselItems = useMemo(() => {
    if (!catalog.data) return []
    const { games, ratings } = catalog.data
    const active = games.filter((g) => g.status === 'ACTIVE')
    const ranked = [...active].sort((a, b) => Number(ratings.get(b.id)?.rating_avg ?? 0) - Number(ratings.get(a.id)?.rating_avg ?? 0))
    return ranked.slice(0, CAROUSEL_SIZE).map((g) => toCarouselItem(g, t, ratings.get(g.id)))
  }, [catalog.data, t])

  // بطاقات "شو جوّك اليوم": كل التصنيفات من السيرفر مع أيقونة وعدد الألعاب المتاحة
  const typeItems = useMemo<TypeItem[]>(() => {
    if (!catalog.data) return []
    const { categories, games } = catalog.data
    const categoryCopy = getCategoryCopy(t)
    return categories.map((c, i) => {
      const { Icon, tone } = categoryVisual(c.name, i)
      const count = games.filter((g) => g.category_id === c.id && g.status === 'ACTIVE').length
      return {
        icon: <Icon weight="duotone" aria-hidden="true" />,
        name: c.name,
        desc: categoryCopy[normalizeArabic(c.name)] ?? c.description ?? '',
        tone,
        to: `/games?category=${c.id}`,
        meta:
          count === 0
            ? t('قريباً', 'Coming soon')
            : count === 1
              ? t('لعبة وحدة', '1 game')
              : count === 2
                ? t('لعبتين', '2 games')
                : t(`${count} ألعاب`, `${count} games`),
      }
    })
  }, [catalog.data, t])

  const partnerCafes = useMemo<CafeItem[]>(() => {
    return (cafes.data ?? [])
      .filter((c: any) => c.status === 'ACTIVE')
      .map((cafe: any) => ({
        id: cafe.id,
        name: cafe.name,
        description: cafe.description || t('مقهى يوفر ألعاب كرت ونرد', 'Café offering Kart W Nard games'),
        address: cafe.address || t('العنوان غير متوفر', 'Address not available'),
        hours: cafeHours(cafe),
        primary_image_url: cafe.primary_image_url,
        rating: cafe.rating_avg ? Number(cafe.rating_avg).toFixed(1) : undefined,
        rating_count: cafe.rating_count,
      }))
  }, [cafes.data, t])

  return (
    <main>
      {/* ══════════════════════ HERO ══════════════════════ */}
      <section className="hero-section" id="home">
        <FloatingPieces pieces={HERO_PIECES} parallax />

        {/* ── ديكور اليسار ── */}

        {/* ── ديكور اليمين ── */}

        {/* ── محتوى HERO ── */}
        <div className="hero-copy">
          <h1>{t('بتبدأ من هون!', 'It all starts here!')}</h1>

          <p>
            {t('لمّة أصحاب، تحدّي عائلي، أو سهرة ما بتنتسى ...', 'A hangout with friends, a family showdown, or an unforgettable night...')}
            <br />
            {t('اختار لعبتك و خلي الباقي علينا !', "Pick your game and leave the rest to us!")}
            <br />
            {t(
              'استمتع بتجربة اللعبة لفترة، أو امتلكها لتكون جزء من كل لَمّة.',
              'Enjoy a game for a while, or own it and make it part of every get-together.',
            )}
          </p>

          <div className="hero-actions">
            <Link className="primary-btn" to="/games">
              {t('اطلب والعب', 'Order & play')}
              <ShoppingBagOpen size={19} weight="bold" />
            </Link>

            <Link className="ghost-btn" to="/quiz">
              {t('محتار؟', 'Not sure?')}
              <ArrowLeft size={15} className="dir-flip" />
            </Link>
          </div>
        </div>

        {/* صورة العيلة الرئيسية */}
        <img
          src={heroImg}
          className="hero-main-img"
          alt={t('عيلة وأصحاب حوالين طاولة ألعاب', 'Family and friends around a game table')}
        />
      </section>

      {/* ══════════════════════ REASONS ══════════════════════ */}
      <section className="section reasons" id="about">
        <FloatingPieces pieces={REASON_PIECES} />

        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">{t('اللعبة اللي بتجمعكم!', 'The game that brings you together!')}</span>
            <h2>{t('مين قال اللعب إلو وقت محدد؟', 'Who says playtime has a schedule?')}</h2>
            <p>
              {t(
                'وين ما كنت ومع مين ما كنت، عنا اللعبة اللي بتحوّل أي قعدة لذكرى حلوة.',
                "Wherever you are and whoever you're with, we've got the game that turns any hangout into a great memory.",
              )}
            </p>
          </div>

          <div className="reason-grid">
            {reasons.map((item) => (
              <article className="reason-card" key={item.title}>
                <span className={`reason-icon ${item.tone}`}>
                  {item.icon}
                </span>

                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════ TYPES ══════════════════════ */}
      <section className="section types-section">
        <FloatingPieces pieces={TYPE_PIECES} />

        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">{t('اختر مود السهرة', 'Set the mood')}</span>
            <h2>{t('شو جوّك اليوم؟', "What's your vibe today?")}</h2>
            <p>
              {t(
                'اختار الفئة اللي بتشبه مزاج قعدتكم وبلّش المغامرة فوراً.',
                "Pick the category that matches your crowd's mood and start the adventure right away.",
              )}
            </p>
          </div>

          {typeItems.length > 0 ? (
            <TypesCarousel items={typeItems} autoplayDelay={3600} />
          ) : catalog.loading ? (
            <TypesSkeleton />
          ) : (
            <p className="home-api-note">
              {t('تعذّر تحميل التصنيفات حالياً.', "Couldn't load categories right now.")}{' '}
              <Link to="/games">{t('تصفّح كل الألعاب', 'Browse all games')}</Link>
            </p>
          )}
        </div>
      </section>

      {/* ══════════════════════ GAMES ══════════════════════ */}
      <section className="section games-section" id="games">
        <FloatingPieces pieces={GAMES_PIECES} />

        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">{t('ألعاب بدك تجربها', 'Games to try')}</span>
            <h2>{t('ألعاب رح تحب تجربها!', "Games you'll love to try!")}</h2>
            <p>
              {t('اخترنا إلك شوية ألعاب بتستاهل تكون جزء من لَمّتك.', "We've picked a few games worth bringing to your next get-together.")}
            </p>
          </div>

          {carouselItems.length > 0 ? (
            <GamesCarousel
              items={carouselItems}
              autoplayDelay={4000}
              onRent={handleAdd('RENTAL')}
              onBuy={handleAdd('PURCHASE')}
              isFavorite={(item) => (item.id ? isFavorite(item.id) : false)}
              onToggleFavorite={(item) => item.id && toggleFavoriteWithToast(item.id, item.title)}
            />
          ) : catalog.loading ? (
            <CarouselSkeleton />
          ) : (
            <p className="home-api-note">
              {catalog.error
                ? t('تعذّر تحميل الألعاب حالياً.', "Couldn't load games right now.")
                : t('ما في ألعاب بعد.', 'No games yet.')}{' '}
              <Link to="/games">{t('تصفّح كل الألعاب', 'Browse all games')}</Link>
            </p>
          )}

          {carouselItems.length > 0 && (
            <div className="section-more">
              <Link to="/games">
                {t('شوف كل الألعاب', 'See all games')}
                <ArrowLeft size={15} aria-hidden="true" className="dir-flip" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ══════════════════════ PLACES ══════════════════════ */}
      <section className="section places-section" id="places">
        <FloatingPieces pieces={PLACES_PIECES} />

        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">
              <Coffee size={12} aria-hidden="true" />
              {t('وين بتلاقي ألعابنا؟', 'Where to find our games')}
            </span>
            <h2>{t('مقاهي شركائنا... العب على أصوله!', 'Our partner cafés... play it right!')}</h2>
            <p>
              {t(
                'حابب تجرب ألعابنا مع فنجان قهوة ولمة حلوة؟ هدول المقاهي عندهم مكتبة من ألعاب كرت ونرد جاهزة إلك!',
                'Want to try our games over a cup of coffee with good company? These cafés have a library of Kart W Nard games ready for you!',
              )}
            </p>
          </div>

          {partnerCafes.length === 0 ? (
            cafes.loading ? <CafeGridSkeleton count={2} compact /> : (
              <p className="home-api-note">
                {cafes.error
                  ? t('تعذّر تحميل المقاهي حالياً.', "Couldn't load cafés right now.")
                  : t('رح نضيف مقاهي شريكة قريباً.', "We'll be adding partner cafés soon.")}
              </p>
            )
          ) : (
            <CafesCarousel items={partnerCafes} autoplayDelay={4500} />
          )}

          <div className="section-more">
            <Link to="/cafes">
              {t('شوف كل المقاهي الشريكة', 'See all partner cafés')}
              <ArrowLeft size={15} aria-hidden="true" className="dir-flip" />
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════ ASSISTANT ══════════════════════ */}
      <section className="container assistant-banner">
        <FloatingPieces pieces={ASSISTANT_PIECES} />

        <div className="assistant-icon">
          <Robot size={42} weight="duotone" />
          <small>{t('رفيق اللعبة', 'Game buddy')}</small>
          <small>{t('5 أسئلة بس!', 'Just 5 questions!')}</small>
        </div>

        <div className="assistant-copy">
          <span className="eyebrow">
            {t('اختيار تفاعلي سريع', 'Quick interactive picker')}
            <Sparkle size={12} weight="fill" />
          </span>

          <h2>
            {t('مو عارف شو اللعبة المناسبة؟ رفيق اللعبة بيساعدك!', "Not sure which game is right? Game buddy's got you!")}
          </h2>

          <p>
            {t(
              'جاوب على كم سؤال صغير ومنلاقي اللعبة اللي بتناسب جوّك وعدد اللاعبين والوقت المتاح عندكم.',
              "Answer a few quick questions and we'll find the game that fits your vibe, your group size and the time you have.",
            )}
          </p>

          <Link className="primary-btn" to="/quiz">
            {t('خلينا نختار لعبتك', "Let's pick your game")}
            <ArrowLeft size={13} className="dir-flip" />
          </Link>
        </div>
      </section>

      {/* ══════════════════════ STEPS ══════════════════════ */}
      <section className="section steps-section">
        <FloatingPieces pieces={STEPS_PIECES} />

        <div className="container">
          <div className="section-heading">
            <h2>{t('اللعب أسهل مما بتتخيل!', 'Playing is easier than you think!')}</h2>
            <p>
              {t('اضغط على أي خطوة لتشوف كيف بتمشي رحلتك مع كرت ونرد.', 'Tap any step to see how your journey with Kart W Nard works.')}
            </p>
          </div>

          <StepsJourney steps={steps} />

          <div className="section-more">
            <Link to="/about">
              {t('كيف بتشتغل كرت ونرد بالتفصيل', 'How Kart W Nard works, in detail')}
              <ArrowLeft size={15} aria-hidden="true" className="dir-flip" />
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════ REVIEWS ══════════════════════ */}
      <section className="section reviews-section">
        <div className="container">
          <div className="section-heading">
            <h2>{t('اللعب أحلى لما تشاركونا تجاربكم!', 'Playing is better when you share your stories!')}</h2>
            <p>
              {t(
                'آراء نموذجية من مجتمع اللاعبين في كرت ونرد (محتوى تجريبي للعرض).',
                'Sample reviews from the Kart W Nard player community (demo content for display).',
              )}
            </p>
          </div>

          <TestimonialsCarousel
            items={testimonials}
            autoplayDelay={3800}
          />
        </div>
      </section>

      {/* ══════════════════════ FINAL CTA ══════════════════════ */}
      <section className="final-cta">
        <FloatingPieces pieces={CTA_PIECES} parallax />
        <div className="container final-cta-inner">
          <div className="final-cta-copy">
            <h2>{t('جاهز تخلي اللمة أحلى؟', 'Ready to make your get-togethers even better?')}</h2>

            <p>
              {t(
                'مئات اللحظات الحلوة والضحك بانتظارك. اختار لعبتك، خلّي السهرة غير!',
                'Hundreds of great moments and laughs are waiting for you. Pick your game and make the night one to remember!',
              )}
            </p>

            <Link to="/games" className="primary-btn">
              <RocketLaunch size={19} weight="bold" />
              {t('يلا نلعب!', "Let's play!")}
            </Link>
          </div>
        </div>
      </section>

      {/* البوب آب — مشترك لكل الألعاب بالهوم */}
      {popup && (
        <AddToCartPopup
          game={popup.game}
          mode={popup.mode}
          onClose={() => setPopup(null)}
        />
      )}
    </main>
  )
}
