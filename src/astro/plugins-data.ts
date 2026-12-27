import pluginsJson from '../data/plugins.json'
import namesJson from '../data/maker-names.json'
import statsJson from '../data/plugin-stats.json'
import { makerKey, ownerOf } from '../lib/makers'
import {
  BUILT_IN,
  CATEGORIES,
  EMPTY_QUERY,
  PAGE_SIZE,
  categorySlug,
  encodeList,
  hasStaticPage,
  pluginPaths,
  queryPlugins,
  shardOf,
  similarPlugins,
  toEntry,
} from '../lib/plugin-catalogue'
import type { PluginEntry, PluginRecord } from '../lib/plugin-catalogue'

/** The marketplace snapshot, written by scripts/refresh-data.mjs. */
const snapshot = pluginsJson as unknown as {
  generatedAt: string | null
  plugins: Array<PluginRecord>
}

/** Each plugin's views, copies and hearts on the marketplace's site, kept
 *  apart from the catalogue since they change on every refresh. */
const stats = statsJson as unknown as Record<string, [number, number, number]>

const names: Record<string, string | undefined> = namesJson

/** A plugin's byline, with its maker's own name where it gives none or only
 *  the login. */
function byline(p: PluginRecord) {
  const login = p.builtIn ? null : ownerOf(p.repo)
  if (!login || (p.author && makerKey(p.author.trim()) !== makerKey(login)))
    return p.author
  return names[makerKey(login)] ?? login
}

const paths = pluginPaths(snapshot.plugins)
const records: Array<PluginRecord> = snapshot.plugins.map((p) => {
  const [views, copies, hearts] = stats[p.id] ?? [0, 0, 0]
  return {
    ...p,
    author: byline(p),
    views,
    copies,
    hearts,
    path: paths.get(p.id),
  }
})
const byId = new Map(records.map((p) => [p.id, p]))
let entries: Array<PluginEntry> | null = null

export const pluginEntries = () => (entries ??= records.map(toEntry))

export const pluginRecord = (id: string) => byId.get(id) ?? null

/** Every plugin, with every field. */
export const pluginRecords = () => records

/** What the plugin pages' left column lists: every community plugin, each
 *  category, and the built-in plugins, with how many each holds. */
export type PluginNav = {
  community: number
  builtin: number
  categories: Array<{ category: string; slug: string; count: number }>
}

export function pluginNav(): PluginNav {
  const all = pluginEntries()
  const community = all.filter((p) => !p.builtIn)
  return {
    community: community.length,
    builtin: all.length - community.length,
    categories: CATEGORIES.map((category) => ({
      category,
      slug: categorySlug(category),
      count: community.filter((p) => p.category === category).length,
    })).filter((c) => c.count > 0),
  }
}

/** The directory as the build renders it, before the whole list loads:
 *  the first plugins of every community plugin, by popularity, and the
 *  counts the Refine column shows. */
export function firstPlugins() {
  const { items, facets } = queryPlugins(pluginEntries(), EMPTY_QUERY)
  return { items: items.slice(0, PAGE_SIZE), total: items.length, facets }
}

/** The plugins that get a page of their own in the build. */
export const staticPlugins = () => records.filter(hasStaticPage)

// The page and the similar-plugin files for older tabs share the same ranking.
const similar = new Map<string, Array<PluginEntry>>()
export function similarEntries(p: PluginRecord) {
  if (!similar.has(p.id))
    similar.set(p.id, similarPlugins(toEntry(p), pluginEntries()))
  return similar.get(p.id)!
}

/** /data/plugins.json: the list the directory searches. */
export const pluginList = () => encodeList(records, snapshot.generatedAt)

/** /data/plugins/<shard>.json: every field, for pages built in the browser. */
export function pluginShards(): Map<string, Array<PluginRecord>> {
  const shards = new Map<string, Array<PluginRecord>>()
  for (const p of records) {
    const key = shardOf(p.path ?? p.id)
    if (!shards.has(key)) shards.set(key, [])
    shards.get(key)!.push(p)
  }
  return shards
}

/**
 * /data/plugins/similar/<shard>.json: the plugins like each one, by its
 * address, worked out here for the pages built in the browser, so a plugin's
 * page loads its shard's few dozen kilobytes rather than the whole list
 * (/data/plugins.json) to find them.
 */
export function pluginSimilarShards(): Map<
  string,
  Record<string, Array<PluginEntry>>
> {
  const shards = new Map<string, Record<string, Array<PluginEntry>>>()
  for (const p of records) {
    const address = p.path ?? p.id
    const key = shardOf(address)
    const shard = shards.get(key) ?? {}
    shards.set(key, shard)
    shard[address] = similarEntries(p)
  }
  return shards
}

/**
 * Where /plugins/<owner>/ leads, for every owner: the plugins on their
 * maker's page, or for Omarchy's own, its built-in plugins. Owners named
 * like the pages under /plugins/ keep those pages.
 */
export function pluginOwnerPages(): Array<{ owner: string; to: string }> {
  const owners = new Set(records.map((p) => p.path!.split('/')[0]))
  return [...owners]
    .filter((owner) => !['view', 'publish'].includes(owner))
    .map((owner) => ({
      owner,
      to:
        owner === 'omarchy'
          ? `/plugins/?category=${BUILT_IN}`
          : `/makers/${encodeURIComponent(owner)}/#plugins`,
    }))
}
