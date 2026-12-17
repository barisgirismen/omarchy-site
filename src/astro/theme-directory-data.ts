import data from '../data/themes.json'
import { collectionCounts, newThemes } from '../lib/theme-directory'
import type { Directory, ThemeCard } from '../lib/theme-directory'

/** The directory as the page and its script both read it: every theme,
 *  and which of them are new this month. Only the directory's own fields,
 *  so it's what the directory's script carries. */
const themes = data.themes as ThemeCard[]
export const directory: Directory = {
  themes,
  fresh: newThemes(themes, data.generatedAt),
}
export const themeCounts = collectionCounts(directory)
/** The release whose stock themes the directory lists. */
export const themesRelease = data.release
