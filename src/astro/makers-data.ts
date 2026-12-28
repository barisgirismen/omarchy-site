import profilesJson from '../data/makers.json'
import {
  shardOf,
  similarPlugins,
  toCard,
  toEntry,
} from '../lib/plugin-catalogue'
import type { PluginRecord } from '../lib/plugin-catalogue'
import {
  MAKER_SHARDS,
  WORK_SHOWN,
  makerKey,
  moreFrom,
  pluginWork,
  rankMakers,
} from '../lib/makers'
import type { Maker, MakerProfile, MakerSummary } from '../lib/makers'
import { pluginEntries } from './plugins-data'
import { getTheme, similarThemes, themes } from './themes-data'

const profiles = new Map(
  Object.entries(profilesJson as Record<string, MakerProfile>),
)

/** Every maker of a listed theme or a community plugin, by lowercased login.
 *  One without a name on GitHub has the one most of their bylines give. */
const makers = new Map<string, Maker>()
const makerOf = (login: string) => {
  const key = makerKey(login)
  const maker = makers.get(key) ?? {
    ...profiles.get(key),
    login,
    themes: [],
    plugins: [],
  }
  makers.set(key, maker)
  return maker
}
for (const theme of themes)
  if (!theme.stock && theme.author) makerOf(theme.author).themes.push(theme)
for (const entry of pluginEntries)
  if (!entry.builtIn && entry.author) makerOf(entry.author).plugins.push(entry)

for (const maker of makers.values()) {
  const { themes, plugins } = maker
  if (!maker.name) {
    const tally = new Map<string, number>()
    for (const { credit } of plugins)
      if (credit) tally.set(credit, (tally.get(credit) ?? 0) + 1)
    const [name] = [...tally].sort((a, b) => b[1] - a[1])[0] ?? []
    if (name && makerKey(name) !== makerKey(maker.login)) maker.name = name
  }
  themes.sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name))
  plugins.sort(
    (a, b) =>
      b.hearts - a.hearts || b.stars - a.stars || a.name.localeCompare(b.name),
  )
}

const work = ({ themes, plugins }: Maker) =>
  [
    ...themes.slice(0, WORK_SHOWN).map((theme) => ({
      stars: theme.stars,
      work: { theme: `${encodeURIComponent(theme.slug)}/${theme.commit}` },
    })),
    ...plugins
      .filter((plugin) => plugin.thumb)
      .sort((a, b) => b.stars - a.stars || b.hearts - a.hearts)
      .slice(0, WORK_SHOWN)
      .map(({ stars, thumb }) => ({ stars, work: pluginWork(thumb!) })),
  ]
    .sort((a, b) => b.stars - a.stars)
    .map((one) => one.work)

const ranked = rankMakers(
  [...makers.values()].map((maker): MakerSummary => {
    const themeStars = maker.themes.reduce((sum, { stars }) => sum + stars, 0)
    return {
      login: maker.login,
      name: maker.name,
      location: maker.location,
      themes: maker.themes.length,
      plugins: maker.plugins.length,
      stars: maker.plugins.reduce((sum, { stars }) => sum + stars, themeStars),
      themeStars,
      hearts: maker.plugins.reduce((sum, { hearts }) => sum + hearts, 0),
      work: work(maker),
    }
  }),
  'stars',
  'all',
)
for (const { maker, rank } of ranked)
  if (rank) makers.get(makerKey(maker.login))!.rank = rank

/** Every maker in brief, the most starred first. */
export const makerList = ranked.map(({ maker }) => maker)

export function makerShards() {
  const shards = Array.from(
    { length: MAKER_SHARDS },
    (): Record<string, Maker> => ({}),
  )
  for (const [key, maker] of makers)
    shards[shardOf(key, MAKER_SHARDS)][key] = maker
  return shards
}

export function themePage(slug: string) {
  const { theme, details } = getTheme(slug)
  const maker = makers.get(makerKey(theme.author ?? ''))
  const more = theme.stock ? null : moreFrom(maker, { theme: slug })
  return { theme, details, more, similar: similarThemes(theme, more?.themes) }
}

/** What a plugin's page shows, whether the build or the browser draws it. */
export function pluginPage(plugin: PluginRecord) {
  const entry = toEntry(plugin)
  const maker = makers.get(makerKey(entry.author ?? ''))
  const more = plugin.builtIn ? null : moreFrom(maker, { plugin: plugin.id })
  const similar = similarPlugins(entry, pluginEntries)
    .map(toCard)
    .filter(({ path }) => !more?.plugins.some((other) => other.path === path))
  return {
    plugin,
    more,
    similar,
  }
}
export type PluginPage = ReturnType<typeof pluginPage>
