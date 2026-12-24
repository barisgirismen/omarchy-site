import detailsJson from '../data/theme-details.json'
import { directory } from './theme-directory-data'
import { allMakers } from './makers-data'
import { makerKey, moreFrom } from '../lib/makers'
import { unlikeness } from '../lib/theme-directory'
import type { ThemeDetails } from '../lib/theme-directory'

export { directory, themeCounts, themesRelease } from './theme-directory-data'

const details = detailsJson as unknown as Record<string, ThemeDetails>
export const themes = directory.themes

/** A theme's page: the theme, the rest of what its page shows, some of its
 *  maker's other work, and the six themes most like it besides those. */
export function getThemePage(slug: string) {
  const theme = themes.find((entry) => entry.slug === slug)
  const own = details[slug]
  if (!theme || !own) return null
  const more = theme.stock
    ? null
    : moreFrom(allMakers().get(makerKey(theme.author ?? '')), {
        theme: theme.slug,
      })
  const shown = new Set(more?.themes.map((other) => other.slug))
  const similar = themes
    .filter((other) => other !== theme && !shown.has(other.slug))
    .map((other) => ({ other, score: unlikeness(theme, other) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 6)
    .map(({ other }) => other)
  return { theme, details: own, more, similar }
}

export type ThemePageData = NonNullable<ReturnType<typeof getThemePage>>
