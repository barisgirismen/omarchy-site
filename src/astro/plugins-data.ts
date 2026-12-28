import pluginsJson from '../data/plugins.json'
import statsJson from '../data/plugin-stats.json'
import {
  BUILT_IN,
  EMPTY_QUERY,
  PAGE_SIZE,
  categorySlug,
  encodeList,
  hasStaticPage,
  pluginPaths,
  queryPlugins,
  similarPlugins,
  toCard,
  toEntry,
} from '../lib/plugin-catalogue'
import type { PluginEntry, PluginRecord } from '../lib/plugin-catalogue'

const snapshot = pluginsJson as { plugins: Array<PluginRecord> }
const stats = statsJson as unknown as Record<string, [number, number, number]>

const paths = pluginPaths(snapshot.plugins)
export const pluginRecords: Array<PluginRecord> = snapshot.plugins.map((p) => {
  const [views, copies, hearts] = stats[p.id] ?? [0, 0, 0]
  return { ...p, views, copies, hearts, path: paths.get(p.id) }
})
const entries = pluginRecords.map(toEntry)
export const staticPlugins = pluginRecords.filter(hasStaticPage)

/** How many plugins each row of the left column holds, by its key. */
export type PluginCounts = Record<string, number>
export const pluginCounts: PluginCounts = {}
for (const { builtIn, category } of entries)
  for (const key of builtIn ? [BUILT_IN] : ['all', categorySlug(category)])
    pluginCounts[key] = (pluginCounts[key] ?? 0) + 1

/** The directory before its whole list loads. */
export function firstPlugins() {
  const { items, facets } = queryPlugins(entries, EMPTY_QUERY)
  return {
    items: (items as PluginEntry[]).slice(0, PAGE_SIZE).map(toCard),
    total: items.length,
    facets,
  }
}
export type FirstPlugins = ReturnType<typeof firstPlugins>

/** /data/plugins.json, which the directory searches. */
export const pluginList = () => encodeList(pluginRecords)

/** What a plugin's page shows, whether the build or the browser draws it. */
export const pluginPage = (plugin: PluginRecord) => ({
  plugin,
  similar: similarPlugins(toEntry(plugin), entries).map(toCard),
})
export type PluginPage = ReturnType<typeof pluginPage>
