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
  /** The catalogue's size at the end of each stretch since the first
   *  listing, oldest first: as many equal stretches of whole days as fit
   *  `COLUMNS`, so the chart keeps its shape as the months go by. */
  growth: Array<{ end: string; total: number }>
}

type Listed = {
  author?: string | null
  listedAt?: string | null
  addedAt?: string | null
}

const DAY = 86_400_000
/** At most this many stretches: dense enough for a smooth climb, few
 *  enough that each is a chunky square on a phone. */
const COLUMNS = 40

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
    const start = dated[0]
    const days = Math.max(1, Math.ceil((now - start) / DAY))
    const span = Math.ceil(days / COLUMNS) * DAY
    let i = 0
    for (let end = start + span; ; end += span) {
      const last = end >= now
      const until = last ? Infinity : end
      while (i < dated.length && dated[i] < until) i++
      growth.push({
        end: new Date(last ? now : end).toISOString().slice(0, 10),
        total: undated + i,
      })
      if (last) break
    }
  }

  return {
    total: plugins.length,
    makers,
    perDay: Math.round(recent / 30),
    since: dated.length ? new Date(dated[0]).toISOString().slice(0, 10) : null,
    growth,
  }
}
