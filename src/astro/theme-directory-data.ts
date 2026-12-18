import data from '../data/themes.json'
import {
  collectionCounts,
  newThemes,
  shadeOf,
  themePaths,
} from '../lib/theme-directory'
import type { Directory, ThemeCard } from '../lib/theme-directory'

/** The directory as the page and its script both read it: every theme,
 *  and which of them are new this month. Only the directory's own fields,
 *  so it's what the directory's script carries. */
const paths = themePaths(data.themes as ThemeCard[])
const themes = (data.themes as ThemeCard[]).map((theme) => ({
  ...theme,
  // strip[1] is the theme's background.
  hue: shadeOf(theme.hue, theme.strip[1]),
  path: paths.get(theme.slug),
}))
export const directory: Directory = {
  themes,
  fresh: newThemes(themes, data.generatedAt),
}
export const themeCounts = collectionCounts(directory)
/** The release whose stock themes the directory lists. */
export const themesRelease = data.release
