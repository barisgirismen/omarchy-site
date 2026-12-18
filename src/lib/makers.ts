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

/** The GitHub login that owns a repository, from its address. */
export function ownerOf(repo: string | null | undefined): string | null {
  const match = /^https:\/\/github\.com\/([^/]+)\//i.exec(repo ?? '')
  return match ? match[1] : null
}

/** Logins are matched without case, as GitHub does. */
export const makerKey = (login: string) => login.toLowerCase()

/** A maker's page. There's no page built for each of the thousands of
 *  makers: the not-found page, which the hosts serve at any address without
 *  a page of its own, draws it there (src/pages/404.astro). */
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
