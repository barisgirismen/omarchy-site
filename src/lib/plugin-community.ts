/** How big the plugin community is, worked out at build time from the
 *  catalogue, for the homepage. */
export type PluginCommunity = {
  /** Plugins in the catalogue. */
  total: number
  /** People and teams who made them, by author name. */
  makers: number
  /** Plugins listed a day, over the catalogue's last 30 days. */
  perDay: number
  /** When the first plugin was listed, as YYYY-MM-DD. */
  since: string | null
  /** The last weeks since the first listing, oldest first: when each started
   *  (a Monday, YYYY-MM-DD), the plugins listed in it, and the catalogue's
   *  size at its end. The last week is cut short at `asOf` (`partial`)
   *  unless it's whole. */
  growth: Array<{
    start: string
    added: number
    total: number
    partial: boolean
  }>
}

type Listed = {
  author?: string | null
  listedAt?: string | null
  addedAt?: string | null
}

const DAY = 86_400_000
const WEEK = 7 * DAY
/** The most weeks the growth shows: half a year, so on a phone its columns
 *  never get too thin to see. */
const GROWTH_WEEKS = 26

/** The Monday, 00:00 UTC, of the week a time falls in. */
function weekOf(at: number) {
  const day = new Date(at)
  const sinceMonday = (day.getUTCDay() + 6) % 7
  return Date.UTC(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate() - sinceMonday,
  )
}

export function pluginCommunity(
  plugins: ReadonlyArray<Listed>,
  asOf: string,
): PluginCommunity {
  const now = Date.parse(asOf)
  const dated = plugins
    .map((p) => Date.parse(p.listedAt ?? p.addedAt ?? ''))
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  // Built-in plugins carry no listing date: they were there from the start.
  const undated = plugins.length - dated.length
  const makers = new Set(
    plugins.flatMap((p) => {
      const name = p.author?.trim().toLowerCase()
      return name ? [name] : []
    }),
  ).size
  const recent = dated.filter((at) => at > now - 30 * DAY).length

  const growth: PluginCommunity['growth'] = []
  if (dated.length) {
    let i = 0
    for (let start = weekOf(dated[0]); start <= now; start += WEEK) {
      const end = start + WEEK
      const from = i
      while (i < dated.length && dated[i] < end) i++
      growth.push({
        start: new Date(start).toISOString().slice(0, 10),
        added: i - from,
        total: undated + i,
        partial: end > now,
      })
    }
  }

  return {
    total: plugins.length,
    makers,
    perDay: Math.round(recent / 30),
    since: dated.length ? new Date(dated[0]).toISOString().slice(0, 10) : null,
    growth: growth.slice(-GROWTH_WEEKS),
  }
}
