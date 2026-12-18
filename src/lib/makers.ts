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

/** A maker's page. Rendered in the browser, as most plugins' are, since a
 *  page each for thousands of makers would outweigh the rest of the site. */
export const makerHref = (login: string) =>
  `/makers/view/?login=${encodeURIComponent(login)}`

/** Their GitHub picture, served by GitHub at any size. */
export const avatarUrl = (login: string, size: number) =>
  `https://github.com/${encodeURIComponent(login)}.png?size=${size}`

export const githubUrl = (login: string) =>
  `https://github.com/${encodeURIComponent(login)}`
