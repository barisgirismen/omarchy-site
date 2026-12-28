import namesJson from '../data/theme-maker-names.json'
import data from '../data/themes.json'
import {
  collectionCounts,
  newThemes,
  shadeOf,
  themePaths,
} from '../lib/theme-directory'
import type { Directory, ThemeCard } from '../lib/theme-directory'

/** What the directory's own script carries, so only what it needs. */
const names: Record<string, string | undefined> = namesJson
const paths = themePaths(data.themes as ThemeCard[])
const themes = (data.themes as ThemeCard[]).map((theme) => ({
  ...theme,
  // strip[1] is the theme's background.
  hue: shadeOf(theme.hue, theme.strip[1]),
  path: paths.get(theme.slug),
  authorName: names[theme.author?.toLowerCase() ?? ''],
}))
export const directory: Directory = {
  themes,
  fresh: newThemes(themes, data.generatedAt),
}
export const themeCounts = collectionCounts(directory)
export const themesRelease = data.release
