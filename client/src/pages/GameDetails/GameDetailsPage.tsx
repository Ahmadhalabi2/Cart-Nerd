import NotFound from '../NotFound/NotFound'
import { usePageMeta } from '../../lib/usePageMeta'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import AddToCartPopup from '../../components/AddToCartPopup/AddToCartPopup'
import GameDetails, { type GameDetailsData, type GameReview, type RelatedGame, type ReviewDraft } from './GameDetails'
import { ErrorState } from '../../components/ui/ui'
import { GameDetailSkeleton } from '../../components/ui/Skeleton'
import { useShopActions } from '../../lib/useShopActions'
import { useAuth } from '../../context/AuthContext'
import { ApiError, errorMessage } from '../../lib/api'
import { adminReviewsApi, gamesApi, reviewsApi } from '../../lib/endpoints'
import { availability, durationLabel, gameImage, LEVEL_LABEL, playersLabel, toNumber } from '../../lib/format'
import type { GameDetail, GameListItem, OrderType, Review } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { loadCatalog } from '../Games/Games'
import './GameDetails.css'
import { tr } from '../../lib/i18n'
import { usePreferences } from '../../context/PreferencesContext'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'


function toDetails(g: GameDetail, categoryName: string, rating: number): GameDetailsData {
  const images = g.media.filter((m) => m.media_type === 'IMAGE')
  return {
    id: String(g.id),
    title: g.name,
    category: categoryName,
    rating,
    description: g.description,
    players: playersLabel(g.min_players, g.max_players),
    duration: durationLabel(g.play_duration_minutes),
    difficulty: LEVEL_LABEL[g.level_game],
    age: tr(`+${g.min_age} سنة`, `${g.min_age}+ years`),
    contents: [],
    manualUrl: g.media.find((m) => m.media_type === 'PDF')?.url,
    videoUrl: g.media.find((m) => m.media_type === 'VIDEO')?.url,
    buyPrice: toNumber(g.purchase_price),
    rentPricePerDay: toNumber(g.rental_price_per_day),
    deliveryNote: tr('التوصيل متاح لباب منزلك — العنوان بتحدده وقت تأكيد الطلب.', 'Delivery right to your door — you set the address when you confirm your order.'),
    available: availability(g).available,
    images: images.length
      ? images.map((m) => ({ src: m.url, alt: g.name }))
      : [],
  }
}

function toRelated(g: GameListItem, categoryName: string, rating: number): RelatedGame {
  return {
    id: String(g.id),
    title: g.name,
    category: categoryName,
    description: g.description,
    image: gameImage(g.primary_image_url) ?? '',
    rating,
    players: playersLabel(g.min_players, g.max_players),
    duration: durationLabel(g.play_duration_minutes),
    buyPrice: toNumber(g.purchase_price),
    rentPricePerDay: toNumber(g.rental_price_per_day),
    available: availability(g).available,
  }
}

/* تحويل Review من الـ API لـ GameReview للـ component */
function toGameReview(r: Review): GameReview {
  return {
    id: String(r.id),
    author: r.user_name,
    date: r.created_at.slice(0, 10),
    rating: r.rating,
    text: r.comment ?? '',
  }
}

export default function GameDetailsPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t, language } = usePreferences()
  const { notify } = useToast()
  const { favorites, toggleFavoriteWithToast } = useShopActions()
  /* شراء/استئجار: نفس النافذة المنبثقة المستعملة بباقي الموقع (عنوان، تاريخ، كمية، موافقة السياسة) */
  const [popup, setPopup] = useState<{ gid: string; mode: OrderType } | null>(null)

  const { user } = useAuth()
  const confirm = useConfirm()
  const detail  = useAsync((signal) => gamesApi.get(id, signal), [id])
  const catalog = useAsync(() => loadCatalog(), [])
  const reviewsAsync = useAsync((signal) => reviewsApi.list(id, signal), [id])
  usePageMeta(detail.data?.name ?? t('تفاصيل اللعبة', 'Game details'), detail.data ? `${detail.data.name}: ${detail.data.description}`.slice(0, 160) : undefined)
  const view = useMemo(() => {
    const game = detail.data
    if (!game) return null
    const names = new Map(catalog.data?.categories.map((c) => [c.id, c.name]) ?? [])
    const ratingOf = (gid: number) => {
      const r = catalog.data?.ratings.get(gid)
      return r ? Math.round(Number(r.rating_avg) * 10) / 10 : 0
    }
    const related = (catalog.data?.games ?? [])
      .filter((g) => g.category_id === game.category_id && g.id !== game.id && g.status === 'ACTIVE')
      .slice(0, 4)
      .map((g) => toRelated(g, names.get(g.category_id) ?? '', ratingOf(g.id)))
    return {
      details: toDetails(game, names.get(game.category_id) ?? tr('ألعاب', 'Games'), ratingOf(game.id)),
      related,
    }
    // language: النصوص المترجمة (العمر، التوصيل، المدة…) بتنبنى هون
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data, catalog.data, language])

  if (detail.loading && !detail.data) return <main className="gd-page"><div className="gd-wrap"><GameDetailSkeleton /></div></main>

  if (detail.error) {
    const notFound = detail.error instanceof ApiError && (detail.error.status === 404 || detail.error.status === 400)
    if (notFound) {
      return (
        <NotFound
          title={t('ما لقينا هاي اللعبة!', "We couldn't find this game!")}
          message={t('يمكن انحذفت من المكتبة أو الرابط غلط. في ألعاب كتير غيرها بانتظارك.', 'It may have been removed from the library, or the link is wrong. Plenty of other games are waiting for you.')}
          back={{ to: '/games', label: t('كل الألعاب', 'All games') }}
        />
      )
    }
    return (
      <main className="gd-page">
        <div className="gd-wrap">
          <ErrorState error={detail.error} onRetry={detail.reload} />
        </div>
      </main>
    )
  }

  if (!view || !detail.data) return null

  // مصدر بيانات السلة: اللعبة الحالية أو وحدة من المقترحات
  const findGame = (gid: string) => {
    const n = Number(gid)
    const current = detail.data!
    if (current.id === n) {
      return {
        id: current.id,
        name: current.name,
        primary_image_url: current.media.find((m) => m.is_primary)?.url ?? null,
        rental_price_per_day: current.rental_price_per_day,
        purchase_price: current.purchase_price,
        // بدونها السلة بتسمح لحد 99 نسخة من هالصفحة
        available_quantity: current.available_quantity,
      }
    }
    return catalog.data?.games.find((g) => g.id === n)
  }

  const openPopup = (mode: OrderType) => (gid: string) => {
    if (findGame(gid)) setPopup({ gid, mode })
  }
  const popupGame = popup ? findGame(popup.gid) : undefined

  const reviews: GameReview[] = (reviewsAsync.data?.items ?? []).map(toGameReview)

  async function handleSubmitReview(draft: ReviewDraft) {
    await reviewsApi.create(id, { rating: draft.rating, comment: draft.text })
    notify(t('تم نشر تعليقك!', 'Your review has been posted!'))
    reviewsAsync.reload()
  }

  /** حذف أي مراجعة — أدمن فقط */
  async function handleDeleteReview(reviewId: string) {
    const ok = await confirm({
      title: t('حذف هالتعليق؟', 'Delete this review?'),
      message: t('التعليق رح ينحذف نهائياً وما بيقدر يرجع.', 'The review will be permanently deleted.'),
      confirmLabel: t('حذف', 'Delete'),
      tone: 'danger',
    })
    if (!ok) return
    try {
      await adminReviewsApi.remove(Number(reviewId))
      notify(t('انحذف التعليق', 'Review deleted'), 'removed')
      reviewsAsync.reload()
    } catch (err) {
      notify(errorMessage(err), 'error')
    }
  }

  return (
    <>
    <GameDetails
      game={view.details}
      reviews={reviews}
      related={view.related}
      favoriteIds={favorites.map(String)}
      onBack={() => navigate('/games')}
      onBrowseAll={() => navigate('/games')}
      onOpenGame={(gid) => navigate(`/games/${gid}`)}
      onToggleFavorite={(gid) => toggleFavoriteWithToast(Number(gid), findGame(gid)?.name ?? t('اللعبة', 'the game'))}
      onBuy={openPopup('PURCHASE')}
      onRent={openPopup('RENTAL')}
      {...(user
        ? { onSubmitReview: handleSubmitReview }
        : { reviewsNotice: t('سجّل دخول لتتمكن من كتابة تعليق على اللعبة.', 'Log in to leave a review for this game.') }
      )}
      {...(user?.role === 'ADMIN' ? { onDeleteReview: handleDeleteReview } : {})}
    />
    {popup && popupGame && (
      <AddToCartPopup game={popupGame} mode={popup.mode} onClose={() => setPopup(null)} />
    )}
    </>
  )
}
