import detailsJson from '../data/theme-details.json'
import { directory } from './theme-directory-data'
import { unlikeness } from '../lib/theme-directory'
import type { ThemeCard, ThemeDetails } from '../lib/theme-directory'

export { themeCounts, themesRelease } from './theme-directory-data'

const details = detailsJson as unknown as Record<string, ThemeDetails>
export const { themes } = directory

export const getTheme = (slug: string) => ({
  theme: themes.find((entry) => entry.slug === slug)!,
  details: details[slug],
})

/** The six themes most like one, besides those its page already has. */
export function similarThemes(theme: ThemeCard, shown: ThemeCard[] = []) {
  return themes
    .filter((other) => other !== theme && !shown.includes(other))
    .map((other) => ({ other, score: unlikeness(theme, other) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 6)
    .map(({ other }) => other)
}
