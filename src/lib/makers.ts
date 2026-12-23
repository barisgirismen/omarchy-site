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
  links?: { x?: string; website?: string }
  themes: Array<ThemeCard>
  plugins: Array<PluginEntry>
}

/** A maker in the makers list: who, and what they've made in all. */
export type MakerSummary = {
  login: string
  name: string | null
  themes: number
  plugins: number
  stars: number
  hearts: number
}

/** The GitHub login that owns a repository, from its address. */
export function ownerOf(repo: string | null | undefined): string | null {
  const match = /^https:\/\/github\.com\/([^/]+)\//i.exec(repo ?? '')
  return match ? match[1] : null
}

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
