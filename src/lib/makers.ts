import { MARKETPLACE_ASSETS, toCard } from './plugin-catalogue.ts'
import type { PluginCard, PluginEntry } from './plugin-catalogue.ts'
import { THEMES_CDN } from './theme-directory.ts'
import type { ThemeCard } from './theme-directory.ts'

/** What a maker's public GitHub profile gives (src/data/makers.json). */
export type MakerProfile = {
  name?: string
  bio?: string
  location?: string
  company?: string
  links?: {
    x?: string
    /** Their page's path: "in/name", or "company/name". */
    linkedin?: string
    website?: string
    /** Whether they take sponsors on GitHub. */
    sponsor?: boolean
  }
}

/** Who made a listed theme or a community plugin, by GitHub login: a plugin's
 *  is its repository's owner, a theme's its author. */
export type Maker = MakerProfile & {
  login: string
  themes: Array<ThemeCard>
  plugins: Array<PluginEntry>
  /** Their place in the makers list by stars; none without a star. */
  rank?: number
}

/** A maker in the makers list: who, and what they've made in all. */
export type MakerSummary = {
  login: string
  name?: string
  themes: number
  plugins: number
  stars: number
  /** How many of those stars are their themes'; the rest are their plugins'. */
  themeStars: number
  hearts: number
  /** Where they are, as their GitHub profile says it. */
  location?: string
  /** Their most starred work that has a picture, most starred first: up to
   *  WORK_SHOWN themes and as many plugins. */
  work: Array<MakerWork>
}

/** A piece of a maker's work in the makers list, by its picture: a theme's
 *  slug and commit, or a plugin's thumbnail without the part they share. */
export type MakerWork = { theme: string } | { plugin: string }

/** How many of a maker's works a row in the list shows. */
export const WORK_SHOWN = 3

const PLUGIN_THUMBS = `${MARKETPLACE_ASSETS}assets/img/plugins/`
export const pluginWork = (thumb: string): MakerWork => ({
  plugin: thumb.startsWith(PLUGIN_THUMBS)
    ? thumb.slice(PLUGIN_THUMBS.length)
    : thumb,
})
export const workUrl = (work: MakerWork) =>
  'theme' in work
    ? `${THEMES_CDN}/v1/previews/${work.theme}/480.webp`
    : /^(\/|https?:)/.test(work.plugin)
      ? work.plugin
      : PLUGIN_THUMBS + work.plugin

/** A row of a maker's other work, for one work's page. */
export type MoreWork = {
  login: string
  themes: Array<ThemeCard>
  plugins: Array<PluginCard>
  /** How many they've made in all, this one too. */
  counts: { themes: number; plugins: number }
}

/** Three of a maker's other works, the most starred of the same kind first, or
 *  null if this is all they've made. */
export function moreFrom(
  maker: Maker | null | undefined,
  work: { theme: string } | { plugin: string },
): MoreWork | null {
  if (!maker) return null
  const themes = maker.themes.filter(
    (theme) => !('theme' in work) || theme.slug !== work.theme,
  )
  const plugins = maker.plugins.filter(
    (plugin) => !('plugin' in work) || plugin.id !== work.plugin,
  )
  if (!themes.length && !plugins.length) return null
  const same = 'theme' in work ? themes.length : plugins.length
  const rest = Math.max(0, 3 - same)
  return {
    login: maker.login,
    themes: themes.slice(0, 'theme' in work ? 3 : rest),
    plugins: plugins.slice(0, 'theme' in work ? rest : 3).map(toCard),
    counts: { themes: maker.themes.length, plugins: maker.plugins.length },
  }
}

/** How many files the makers' pages are in, some 60 to each. */
export const MAKER_SHARDS = 64

export const makerKey = (login: string) => login.toLowerCase()

/** Drawn in the browser (lib/clean-routes.ts). */
export const makerHref = (login: string) =>
  `/makers/${encodeURIComponent(makerKey(login))}/`

/** Within a kind only what they've made of it counts. */
export type MakerKind = 'all' | 'themes' | 'plugins'
export const MAKER_KINDS: Array<MakerKind> = ['all', 'plugins', 'themes']

const madeIn = (maker: MakerSummary, kind: MakerKind) =>
  kind === 'all' ? maker.themes + maker.plugins : maker[kind]
export const starsIn = (maker: MakerSummary, kind: MakerKind) =>
  kind === 'all'
    ? maker.stars
    : kind === 'themes'
      ? maker.themeStars
      : maker.stars - maker.themeStars

export const compareNames = new Intl.Collator(undefined, {
  sensitivity: 'base',
}).compare

/** The orders, each falling back on the others, then the login, so equal
 *  makers keep a steady order. */
export type MakerSort = 'stars' | 'made' | 'name'
type Order = (a: MakerSummary, b: MakerSummary, kind?: MakerKind) => number
const MAKER_ORDERS: Record<MakerSort, Order> = {
  stars: (a, b, kind = 'all') =>
    starsIn(b, kind) - starsIn(a, kind) ||
    b.hearts - a.hearts ||
    madeIn(b, kind) - madeIn(a, kind) ||
    a.login.localeCompare(b.login),
  made: (a, b, kind = 'all') =>
    madeIn(b, kind) - madeIn(a, kind) ||
    starsIn(b, kind) - starsIn(a, kind) ||
    b.hearts - a.hearts ||
    a.login.localeCompare(b.login),
  name: (a, b) =>
    compareNames(a.name ?? a.login, b.name ?? b.login) ||
    a.login.localeCompare(b.login),
}

/** Equal makers share a place. One with no stars has none, as makers by name
 *  have none. */
export type RankedMaker = { maker: MakerSummary; rank: number | null }

export function rankMakers(
  makers: Array<MakerSummary>,
  sort: MakerSort,
  kind: MakerKind,
): Array<RankedMaker> {
  const sorted = makers
    .filter((maker) => madeIn(maker, kind) > 0)
    .sort((a, b) => MAKER_ORDERS[sort](a, b, kind))
  if (sort === 'name') return sorted.map((maker) => ({ maker, rank: null }))
  const value = sort === 'stars' ? starsIn : madeIn
  let rank = 0
  let last = -1
  return sorted.map((maker, i) => {
    const n = value(maker, kind)
    if (n !== last) rank = i + 1
    last = n
    return { maker, rank: n > 0 ? rank : null }
  })
}
