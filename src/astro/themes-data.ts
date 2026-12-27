import detailsJson from '../data/theme-details.json'
import { directory } from './theme-directory-data'
import { unlikeness } from '../lib/theme-directory'
import type { ThemeDetails } from '../lib/theme-directory'

export { directory, themeCounts, themesRelease } from './theme-directory-data'

const details = detailsJson as unknown as Record<string, ThemeDetails>
export const themes = directory.themes

/** A theme's page: the theme, the rest of what its page shows, and the
 *  four themes most like it. */
export function getThemePage(slug: string) {
  const theme = themes.find((entry) => entry.slug === slug)
  const more = details[slug]
  if (!theme || !more) return null
  const similar = themes
    .filter((other) => other !== theme)
    .map((other) => ({ other, score: unlikeness(theme, other) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map(({ other }) => other)
  return { theme, details: more, similar }
}

export type ThemePageData = NonNullable<ReturnType<typeof getThemePage>>
