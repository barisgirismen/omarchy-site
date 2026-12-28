/** The plugin community in numbers, from the marketplace's catalog. */
export type PluginCommunity = {
  total: number
  /** People and teams who made them. */
  makers: number
  /** Plugins listed a day, over the last 30 days. */
  perDay: number
  /** The last weeks, oldest first: the Monday each started, the plugins listed
   *  in it, and how many there were by its end. */
  growth: Array<{
    start: string
    added: number
    total: number
    /** The week the catalog was published in. */
    partial: boolean
  }>
}

const DAY = 86_400_000
const WEEK = 7 * DAY
/** Half a year at most, or on a phone its columns get too thin to see. */
const GROWTH_WEEKS = 26
/** Weeks counted from a Monday. The epoch was a Thursday. */
const weekOf = (at: number) =>
  Math.floor((at + 3 * DAY) / WEEK) * WEEK - 3 * DAY

export function pluginCommunity(
  plugins: ReadonlyArray<{ author: string | null; addedAt: string | null }>,
  asOf: string,
): PluginCommunity {
  const now = Date.parse(asOf)
  const listed = plugins
    .flatMap(({ addedAt }) => (addedAt ? [Date.parse(addedAt)] : []))
    .filter((at) => Number.isFinite(at) && at <= now)
    .sort((a, b) => a - b)
  // Built-in plugins have no day they were listed: they were there first.
  const first = Math.max(
    weekOf(listed[0] ?? now),
    weekOf(now) - (GROWTH_WEEKS - 1) * WEEK,
  )
  let total = plugins.length - listed.filter((at) => at >= first).length
  const growth: PluginCommunity['growth'] = []
  for (let start = first; start <= now; start += WEEK) {
    const added = listed.filter((at) => at >= start && at < start + WEEK).length
    total += added
    growth.push({
      start: new Date(start).toISOString().slice(0, 10),
      added,
      total,
      partial: start + WEEK > now,
    })
  }
  return {
    total: plugins.length,
    makers: new Set(
      plugins.flatMap(({ author }) => author?.toLowerCase() ?? []),
    ).size,
    perDay: Math.round(listed.filter((at) => at > now - 30 * DAY).length / 30),
    growth,
  }
}
