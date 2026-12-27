// By its file, as scripts/assemble-static.mjs loads this without Vite.
import { THEMES_CDN } from './theme-directory.ts'
import type { PluginEntry } from '@/lib/plugin-catalogue'
import type { ThemeCard } from '@/lib/theme-directory'

/**
 * The people and organizations behind the community's themes and
 * plugins, each known by their GitHub login: a plugin's is the owner of
 * its repository, a theme's is its author, which the registry takes from
 * the same place. A maker's page shows both, with their GitHub picture.
 */
export type Maker = {
  login: string
  /** The name their plugins give, when it isn't just the login. */
  name: string | null
  /** Public GitHub bio or organization description, if provided. */
  bio?: string
  /** Where they are, as their GitHub profile says it. */
  location?: string
  /** Where they work, as their GitHub profile says it. */
  company?: string
  links?: {
    x?: string
    /** Their page's path: "in/name", or "company/name". */
    linkedin?: string
    website?: string
    /** Whether they take sponsors on GitHub. */
    sponsor?: boolean
  }
  themes: Array<ThemeCard>
  plugins: Array<PluginEntry>
  /** Their place in the makers list by stars; none without a star. */
  rank?: number
}

/** A maker in the makers list: who, and what they've made in all. */
export type MakerSummary = {
  login: string
  name: string | null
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

const PLUGIN_THUMBS = 'https://plugins.omarchy.org/assets/img/plugins/'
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

/** The GitHub login that owns a repository, from its address. */
export function ownerOf(repo: string | null | undefined): string | null {
  const match = /^https:\/\/github\.com\/([^/]+)\//i.exec(repo ?? '')
  return match ? match[1] : null
}

/** Some of the rest of what a maker has made, for one work's page. */
export type MoreWork = {
  login: string
  themes: Array<ThemeCard>
  plugins: Array<PluginEntry>
  /** How many they've made in all, this one too. */
  counts: { themes: number; plugins: number }
}

/** A row of a maker's other work: their most starred of the same kind, then
 *  of the other. Null if this is all they've made. */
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
  // Three in all: as many of the same kind as there are, then the other.
  const same = 'theme' in work ? themes.length : plugins.length
  const rest = Math.max(0, 3 - same)
  return {
    login: maker.login,
    themes: themes.slice(0, 'theme' in work ? 3 : rest),
    plugins: plugins.slice(0, 'theme' in work ? rest : 3),
    counts: { themes: maker.themes.length, plugins: maker.plugins.length },
  }
}

/** Plugins like one, less those already shown as its maker's. */
export const notIn = (plugins: Array<PluginEntry>, more: MoreWork | null) =>
  plugins.filter((p) => !more?.plugins.some((other) => other.id === p.id))

/** Logins are matched without case, as GitHub does. */
export const makerKey = (login: string) => login.toLowerCase()

/** A maker's page, by their login lowercased. There's no page built for
 *  each of the thousands of makers: a link loads /makers/ in its place,
 *  which reads the address (src/lib/clean-routes.ts), and a visit from
 *  outside reaches the not-found page, which sends it there
 *  (src/pages/404.astro, src/pages/makers/index.astro). */
export const makerHref = (login: string) =>
  `/makers/${encodeURIComponent(login.toLowerCase())}/`

/** Who made a plugin, as its address says: its owner, but none for the
 *  built-in plugins, which are Omarchy's. */
export const pluginMaker = (p: { path: string; builtIn?: boolean }) =>
  p.builtIn ? null : p.path.split('/')[0]

/** The login a maker's address names, or null at any other address. */
export function makerLoginAt(pathname: string): string | null {
  const match = /^\/makers\/([^/]+)\/?$/.exec(pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

/** Their GitHub picture, served by GitHub at any size, straight from its
 *  image host rather than through github.com's redirect. */
export const avatarUrl = (login: string, size: number) =>
  `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${size}`

export const githubUrl = (login: string) =>
  `https://github.com/${encodeURIComponent(login)}`

/** Which makers the list shows: everyone, or those with a theme or a plugin
 *  listed. Within a kind only what they've made of it counts. */
export type MakerKind = 'all' | 'themes' | 'plugins'
export const MAKER_KINDS: Array<MakerKind> = ['all', 'plugins', 'themes']

export const madeIn = (maker: MakerSummary, kind: MakerKind) =>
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
export const MAKER_ORDERS: Record<MakerSort, Order> = {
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

/** A maker with their place in the order. Equal makers share a place, and
 *  one with no stars has none, as makers by name have none. */
export type RankedMaker = { maker: MakerSummary; rank: number | null }

/** Makers of a kind in an order, each with their place. */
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
