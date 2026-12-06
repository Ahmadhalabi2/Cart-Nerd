import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Heart, MagnifyingGlass, SlidersHorizontal, X } from '@phosphor-icons/react'

import './Games.css'
import CustomSelect from '../../components/CustomSelect/CustomSelect'
import GamesPager from './GamesPager'
import { ErrorState } from '../../components/ui/ui'
import { GameGridSkeleton } from '../../components/ui/Skeleton'
import { categoriesApi, gamesApi } from '../../lib/endpoints'
import { useGamesPages } from './useGamesPages'
import { LEVEL_LABEL } from '../../lib/format'
import type { Category, GameListItem, TopRatedGame } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { useShopActions } from '../../lib/useShopActions'
import { usePageMeta } from '../../lib/usePageMeta'
import { usePreferences } from '../../context/PreferencesContext'


const ALL = 'all'

type SortKey = 'default' | 'newest' | 'name' | 'rent-asc' | 'rent-desc' | 'buy-asc' | 'buy-desc'
const SORT_KEYS: SortKey[] = ['default', 'newest', 'name', 'rent-asc', 'rent-desc', 'buy-asc', 'buy-desc']
const num = (v: string) => Number(v) || 0

const SORTERS: Record<Exclude<SortKey, 'default'>, (a: GameListItem, b: GameListItem) => number> = {
  newest: (a, b) => b.id - a.id,
  name: (a, b) => a.name.localeCompare(b.name, 'ar'),
  'rent-asc': (a, b) => num(a.rental_price_per_day) - num(b.rental_price_per_day),
  'rent-desc': (a, b) => num(b.rental_price_per_day) - num(a.rental_price_per_day),
  'buy-asc': (a, b) => num(a.purchase_price) - num(b.purchase_price),
  'buy-desc': (a, b) => num(b.purchase_price) - num(a.purchase_price),
}
// قيم الفلاتر المسموحة بالرابط (/games?players=2-4&time=<30&age=12%2B&level=EASY)، متل ما بيبعتها «محتار؟»
export const FILTER_VALUES = {
  players: ['2-4', '5-8', '9+'],
  time: ['<30', '30-60', '>60'],
  age: ['<8', '8-11', '12+'],
  level: ['EASY', 'MEDIUM', 'HARD'],
} as const

// دالة مش ثوابت: النصوص بتنحسب وقت الرندر حسب اللغة
type T = (ar: string, en: string) => string

const getFilterOptions = (t: T) => ({
  playerOptions: [
    { label: t('عدد اللاعبين', 'Players'), value: ALL },
    { label: t('2-4 لاعبين', '2-4 players'), value: '2-4' },
    { label: t('5-8 لاعبين', '5-8 players'), value: '5-8' },
    { label: t('9 لاعبين أو أكثر', '9+ players'), value: '9+' },
  ],
  timeOptions: [
    { label: t('مدة اللعب', 'Play time'), value: ALL },
    { label: t('أقل من 30 دقيقة', 'Under 30 min'), value: '<30' },
    { label: t('30-60 دقيقة', '30-60 min'), value: '30-60' },
    { label: t('أكثر من 60 دقيقة', 'Over 60 min'), value: '>60' },
  ],
  ageOptions: [
    { label: t('العمر المناسب', 'Age'), value: ALL },
    { label: t('ألعاب أطفال (أقل من 8)', 'Kids (under 8)'), value: '<8' },
    { label: t('ألعاب يافعين (8-11)', 'Tweens (8-11)'), value: '8-11' },
    { label: t('ألعاب الكبار (12 وأكثر)', 'Teens & adults (12+)'), value: '12+' },
  ],
  difficultyOptions: [
    { label: t('الصعوبة', 'Difficulty'), value: ALL },
    { label: LEVEL_LABEL.EASY, value: 'EASY' },
    { label: LEVEL_LABEL.MEDIUM, value: 'MEDIUM' },
    { label: LEVEL_LABEL.HARD, value: 'HARD' },
  ],
})

// اللعبة بتناسب المدى إذا في تقاطع بين [min_players, max_players] والمدى المختار
function matchesPlayers(g: GameListItem, v: string) {
  if (v === '2-4') return g.min_players <= 4 && g.max_players >= 2
  if (v === '5-8') return g.min_players <= 8 && g.max_players >= 5
  if (v === '9+') return g.max_players >= 9
  return true
}

function matchesTime(g: GameListItem, v: string) {
  const m = g.play_duration_minutes
  if (v === '<30') return m < 30
  if (v === '30-60') return m >= 30 && m <= 60
  if (v === '>60') return m > 60
  return true
}

function matchesAge(g: GameListItem, v: string) {
  if (v === '<8') return g.min_age < 8
  if (v === '8-11') return g.min_age >= 8 && g.min_age <= 11
  if (v === '12+') return g.min_age >= 12
  return true
}

interface CatalogData {
  games: GameListItem[]
  categories: Category[]
  ratings: Map<number, TopRatedGame>
}

export async function loadCatalog(): Promise<CatalogData> {
  // جلب كل الألعاب (pagination loop)
  const allGames: GameListItem[] = []
  let cursor: string | null | undefined = undefined
  
  // Loop through all pages
  while (true) {
    const url = cursor 
      ? `/api/v1/games?cursor=${encodeURIComponent(cursor)}` 
      : '/api/v1/games'
    
    // Use raw fetch to get full response structure
    const response = await fetch(url, { 
      credentials: 'include',
      headers: {
        'X-CSRF-Protection': '1'
      }
    })
    const json = await response.json()
    
    // Extract data from backend wrapper {success, statusCode, message, data}
    const page = json.data || json
    
    // Backend returns {items: [...], next_cursor: "...", has_more: true}
    if (page && typeof page === 'object' && 'items' in page && Array.isArray(page.items)) {
      allGames.push(...page.items)
      
      // Check if there are more pages
      if (!page.has_more || !page.next_cursor) {
        break
      }
      cursor = page.next_cursor
    } else if (Array.isArray(page)) {
      // Fallback if backend returns array directly
      allGames.push(...page)
      break
    } else {
      console.error('Unexpected games API response format:', page)
      break
    }
  }

  const [categories, top] = await Promise.all([
    categoriesApi.list(),
    gamesApi.topRated().catch(() => [] as TopRatedGame[]),
  ])
  
  return { games: allGames, categories, ratings: new Map(top.map((t) => [t.id, t])) }
}

export default function Games() {
  const { t } = usePreferences()
  usePageMeta(
    t('كل الألعاب', 'All games'),
    t(
      'تصفّح مكتبة ألعاب الطاولة: استراتيجية، حفلات، ألغاز، أطفال وأكتر. فلتر حسب عدد اللاعبين والوقت والعمر.',
      'Browse our board game library: strategy, party, puzzles, kids and more. Filter by players, play time and age.',
    ),
  )
  const { playerOptions, timeOptions, ageOptions, difficultyOptions } = useMemo(() => getFilterOptions(t), [t])
  const [params, setParams] = useSearchParams()
  // الفئات والتقييمات (طلب خفيف) — الألعاب نفسها بتجي من السيرفر بصفحات وفلترة
  const meta = useAsync(async () => {
    const [categories, top]: [Category[], TopRatedGame[]] = await Promise.all([categoriesApi.list(), gamesApi.topRated().catch(() => [] as TopRatedGame[])])
    return { categories, ratings: new Map(top.map((t) => [t.id, t])) }
  }, [])
  const data = meta.data
  const { favorites } = useShopActions()

  // كل الفلاتر والبحث والترتيب محفوظين بالرابط: الزبون ينسخه وبيبعته وبيفتح نفس النتيجة
  const fromUrl = (key: keyof typeof FILTER_VALUES) => {
    const v = params.get(key)
    return v && (FILTER_VALUES[key] as readonly string[]).includes(v) ? v : ALL
  }
  const category = params.get('category') ?? ALL
  const players = fromUrl('players')
  const time = fromUrl('time')
  const age = fromUrl('age')
  const difficulty = fromUrl('level')
  const sortParam = params.get('sort')
  const sort: SortKey = SORT_KEYS.includes(sortParam as SortKey) ? (sortParam as SortKey) : 'default'
  const [search, setSearch] = useState(() => params.get('q') ?? '')
  const [onlyFavorites, setOnlyFavorites] = useState(false)

  // فلترة السيرفر: البحث بالاسم + الفئة + الصعوبة. باقي الفلاتر (لاعبين/مدة/عمر كمدى) والترتيب والمفضلة بتشتغل على الألعاب المحمّلة،
  // فعند استعمالها بنكمّل جلب كل الصفحات (10 بكل طلب) حتى تكون النتيجة كاملة.
  const urlQ = (params.get('q') ?? '').trim()
  const serverQuery = onlyFavorites
    ? {}
    : { q: urlQ || undefined, category_id: category === ALL ? undefined : category, level_game: difficulty === ALL ? undefined : difficulty }
  const needAll = onlyFavorites || sort !== 'default' || players !== ALL || time !== ALL || age !== ALL
  const pages = useGamesPages(serverQuery, needAll)
  const { error, loading, reload } = { error: pages.error ?? meta.error, loading: pages.loading && pages.items.length === 0, reload: () => { pages.reload(); meta.reload() } }

  /** بيحدّث بارامتر واحد بالرابط (القيمة الافتراضية/الفاضية بتنشال منه) */
  const setParam = (key: string, value: string, empty: string = ALL) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (!value || value === empty) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  const setCategory = (value: string) => setParam('category', value)
  const setPlayers = (value: string) => setParam('players', value)
  const setTime = (value: string) => setParam('time', value)
  const setAge = (value: string) => setParam('age', value)
  const setDifficulty = (value: string) => setParam('level', value)

  // البحث بينكتب للرابط بعد ما يوقف الزبون عن الكتابة (بدون ما نعبّي سجل المتصفح)
  useEffect(() => {
    const id = window.setTimeout(() => setParam('q', search.trim(), ''), 300)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const categoryName = useMemo(() => new Map(data?.categories.map((c) => [c.id, c.name]) ?? []), [data])

  const categoryOptions = useMemo(
    () => [{ label: t('الفئة', 'Category'), value: ALL }, ...(data?.categories.map((c) => ({ label: c.name, value: String(c.id) })) ?? [])],
    [data, t],
  )

  const sortOptions = useMemo(
    () => [
      { label: t('ترتيب: الافتراضي', 'Sort: Default'), value: 'default' },
      { label: t('الأحدث', 'Newest'), value: 'newest' },
      { label: t('الاسم (أ → ي)', 'Name (A → Z)'), value: 'name' },
      { label: t('الإيجار: الأرخص أولاً', 'Rental: low to high'), value: 'rent-asc' },
      { label: t('الإيجار: الأغلى أولاً', 'Rental: high to low'), value: 'rent-desc' },
      { label: t('الشراء: الأرخص أولاً', 'Price: low to high'), value: 'buy-asc' },
      { label: t('الشراء: الأغلى أولاً', 'Price: high to low'), value: 'buy-desc' },
    ],
    [t],
  )

  const changeSort = (value: string) => setParam('sort', value, 'default')

  const visibleGames = useMemo(() => {
    const games = pages.items
    const ordered = (list: GameListItem[]) => (sort === 'default' ? list : [...list].sort(SORTERS[sort]))
    // المفضلة قائمة شخصية: بتنعرض كاملة بدون بحث ولا فلاتر (والفلاتر بتضل محفوظة للرجعة)
    if (onlyFavorites) return ordered(games.filter((g) => favorites.includes(g.id)))
    // البحث والفئة والصعوبة جايين مفلترين من السيرفر؛ هون بس المدى (لاعبين/مدة/عمر)
    return ordered(games.filter((g) => matchesPlayers(g, players) && matchesTime(g, time) && matchesAge(g, age)))
  }, [pages.items, players, time, age, onlyFavorites, favorites, sort])

  const resetFilters = () => {
    setSearch('')
    setParams(new URLSearchParams(), { replace: true }) // الفئة والفلاتر والترتيب كلها من الرابط
    setOnlyFavorites(false)
  }

  return (
    <main className="games-page">
      <div className="games-container">
        {/* عنوان الصفحة */}
        <header className="games-heading">
          <div className="games-heading-text">
            {onlyFavorites ? (
              <>
                <span className="games-eyebrow">{t('مفضلتك', 'Your favorites')}</span>
                <h1>{t('ألعابك المفضلة', 'Your favorite games')}</h1>
                <p>{t('الألعاب اللي حفظتها لترجعلها بسرعة.', 'The games you saved to come back to quickly.')}</p>
              </>
            ) : (
              <>
                <span className="games-eyebrow">{t('مكتبة كرت ونرد', 'The Kart W Nard library')}</span>
                <h1>{t('كل الألعاب بمكان واحد!', 'All the games in one place!')}</h1>
                <p>{t('دور، اكتشف، واختار اللعبة اللي على جوّك.', 'Browse, discover, and pick the game that matches your vibe.')}</p>
              </>
            )}
          </div>

          {/* زر المفضلة في رأس الصفحة */}
          <button
            className={`games-fav-toggle${onlyFavorites ? ' is-active' : ''}`}
            onClick={() => setOnlyFavorites((v) => !v)}
            aria-pressed={onlyFavorites}
            aria-label={onlyFavorites ? t('عرض كل الألعاب', 'Show all games') : t('عرض المفضلة', 'Show favorites')}
          >
            <Heart size={15} weight={onlyFavorites ? 'fill' : 'regular'} aria-hidden="true" />
            {/* النص بـ span لحتى ينخفى عالموبايل ويضل القلب لحاله (الاسم للقارئ من aria-label) */}
            <span className="games-fav-label">{t('المفضلة', 'Favorites')}</span>
            {favorites.length > 0 && (
              <span className="games-fav-count">{favorites.length > 99 ? '99+' : favorites.length}</span>
            )}
          </button>
        </header>

        {/* البحث والفلاتر (مخفية بوضع المفضلة) */}
        {!onlyFavorites && (
        <section className="games-filter-panel" aria-label={t('البحث وتصفية الألعاب', 'Search and filter games')}>
          <label className="games-search">
            <MagnifyingGlass size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('ابحث باسم اللعبة، الفئة، أو كلمة مفتاحية...', 'Search by game name, category, or keyword...')}
              aria-label={t('بحث', 'Search')}
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label={t('مسح البحث', 'Clear search')}>
                <X size={15} />
              </button>
            )}
          </label>

          <div className="games-filter-row">
            <CustomSelect placeholder={t('الفئة', 'Category')} value={category} onChange={setCategory} options={categoryOptions} />
            <CustomSelect placeholder={t('عدد اللاعبين', 'Players')} value={players} onChange={setPlayers} options={playerOptions} />
            <CustomSelect placeholder={t('مدة اللعب', 'Play time')} value={time} onChange={setTime} options={timeOptions} />
            <CustomSelect placeholder={t('العمر', 'Age')} value={age} onChange={setAge} options={ageOptions} />
            <CustomSelect placeholder={t('الصعوبة', 'Difficulty')} value={difficulty} onChange={setDifficulty} options={difficultyOptions} />
          </div>
        </section>
        )}

        {loading || !data ? (
          <GameGridSkeleton count={9} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <>
            {/* شريط النتائج والفلاتر النشطة */}
            <div className="games-results-bar">
              {/* يسار: الفئة النشطة */}
              {!onlyFavorites && category !== ALL && (
                <div className="games-active-filter">
                  {t('الفئة', 'Category')}: {categoryName.get(Number(category)) ?? category}
                  <button onClick={() => setCategory(ALL)} aria-label={t('إزالة فلتر الفئة', 'Remove category filter')}>
                    <X size={12} />
                  </button>
                </div>
              )}

              {/* يمين: عدد النتائج + مسح الفلاتر */}
              <div className="games-results-start">
                <div className="games-results-count">
                  {onlyFavorites ? (
                    <>
                      <Heart size={14} weight="fill" />
                      <b>{visibleGames.length}</b> {t('لعبة بالمفضلة', visibleGames.length === 1 ? 'favorite game' : 'favorite games')}
                    </>
                  ) : (
                    <>
                      <SlidersHorizontal size={14} />
                      {t('عرض', 'Showing')} <b>{visibleGames.length}</b> {t('من أصل', 'of')} <b>{!needAll && pages.total !== null ? pages.total : pages.hasMore ? `${pages.items.length}+` : pages.items.length}</b>{' '}
                      {t('لعبة', 'games')}
                    </>
                  )}
                </div>

                {!onlyFavorites && (
                  <button className="games-reset" onClick={resetFilters}>
                    {t('مسح الفلاتر', 'Clear filters')} <X size={12} />
                  </button>
                )}

                <CustomSelect
                  size="sm"
                  inline
                  className="games-sort"
                  ariaLabel={t('ترتيب النتائج', 'Sort results')}
                  placeholder={t('ترتيب', 'Sort')}
                  value={sort}
                  onChange={changeSort}
                  options={sortOptions}
                />
              </div>
            </div>

            {/* بطاقات الألعاب */}
            {visibleGames.length > 0 ? (
              <>
                <GamesPager games={visibleGames} categoryName={categoryName} ratings={data?.ratings} />
                {pages.hasMore && (
                  <div className="games-load-more">
                    <button type="button" className="games-reset" onClick={pages.loadMore} disabled={pages.loading}>
                      {pages.loading
                        ? t('جارٍ التحميل...', 'Loading...')
                        : pages.total !== null
                          ? t(`عرض المزيد (${Math.max(0, pages.total - pages.items.length)} لعبة متبقية)`, `Show more (${Math.max(0, pages.total - pages.items.length)} left)`)
                          : t('عرض المزيد من الألعاب', 'Show more games')}
                    </button>
                  </div>
                )}
              </>
            ) : (
              onlyFavorites ? (
                // المفضلة فاضية: منشرح كيف تنضاف الألعاب بدل رسالة "ما لقينا نتائج"
                <div className="games-empty games-empty--fav">
                  <Heart size={25} weight="fill" />
                  <h2>{t('مفضلتك لسا فاضية', 'Your favorites list is empty')}</h2>
                  <p>{t('اكبس على ♡ بأي لعبة بتعجبك، بتنحفظ هون لترجعلها بسرعة.', 'Tap ♡ on any game you like and it will be saved here for later.')}</p>
                  <button onClick={() => setOnlyFavorites(false)}>{t('تصفّح الألعاب', 'Browse games')}</button>
                </div>
              ) : (
                <div className="games-empty">
                  <MagnifyingGlass size={25} />
                  <h2>{t('ما لقينا ألعاب بهالمواصفات', 'No games match these filters')}</h2>
                  <p>{t('جرّب تغيّر كلمات البحث أو امسح الفلاتر.', 'Try different search words or clear the filters.')}</p>
                  <button onClick={resetFilters}>{t('عرض كل الألعاب', 'Show all games')}</button>
                </div>
              )
            )}
          </>
        )}
      </div>
    </main>
  )
}
