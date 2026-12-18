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

/** A maker's page. There's no page built for each of the thousands of
 *  makers. The hosts serve the not-found page at an address without a page
 *  of its own, which sends a maker's on to /makers/?login=…, and that page
 *  puts the maker's address back and draws their page (src/pages/404.astro,
 *  src/pages/makers/index.astro). Links to it load the page whole
 *  (data-astro-reload), so the router never swaps the not-found page in. */
export const makerHref = (login: string) =>
  `/makers/${encodeURIComponent(login)}/`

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
