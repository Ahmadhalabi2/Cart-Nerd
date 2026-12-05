/** مسودة اختيارات الاشتراك: بتنحفظ بالجهاز لحد ما الإدارة توافق ويثبّت الزبون ألعابه */
export type Tier = 'A' | 'B' | 'C'
export type WeekPick = Record<Tier, number[]>
export const WEEKS = [1, 2, 3, 4] as const

export const emptyWeek = (): WeekPick => ({ A: [], B: [], C: [] })
export const emptyWeeks = (): WeekPick[] => WEEKS.map(emptyWeek)
export const weekIds = (w: WeekPick) => [...w.A, ...w.B, ...w.C]

export interface SubscriptionDraft {
  weeks: WeekPick[]
  /** yyyy-mm-dd */
  deliveryDate: string
}

const key = (id: number) => `kn-sub-draft-${id}`

export function saveDraft(id: number, draft: SubscriptionDraft) {
  try { localStorage.setItem(key(id), JSON.stringify(draft)) } catch { /* التخزين مقفول */ }
}

export function loadDraft(id: number): SubscriptionDraft | null {
  try {
    const raw = localStorage.getItem(key(id))
    if (!raw) return null
    const d = JSON.parse(raw) as SubscriptionDraft
    if (!Array.isArray(d.weeks) || d.weeks.length !== 4) return null
    return d
  } catch {
    return null
  }
}

export function clearDraft(id: number) {
  try { localStorage.removeItem(key(id)) } catch { /* */ }
}

/** إضافة/إزالة لعبة بأسبوع: المجموع حتى games_per_week، وفئة C لها حد (max_c_games) */
export function toggleInWeek(week: WeekPick, tier: Tier, id: number, quota: { gamesPerWeek: number; maxC: number }): WeekPick {
  const cur = week[tier]
  if (cur.includes(id)) return { ...week, [tier]: cur.filter((x) => x !== id) }
  if (weekIds(week).length >= quota.gamesPerWeek) return week
  if (tier === 'C' && cur.length >= quota.maxC) return week
  return { ...week, [tier]: [...cur, id] }
}

/** أي فئة تبع كل لعبة (للتحويل من اختيارات محفوظة بالسيرفر) */
export function weekFromGames(games: { game_id: number; subscription_tier: Tier }[]): WeekPick {
  const w = emptyWeek()
  for (const g of games) w[g.subscription_tier].push(g.game_id)
  return w
}
