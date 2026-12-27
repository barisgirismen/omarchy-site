import type { PluginPage } from '@/astro/makers-data'
import { decodeList, pageShardOf } from '@/lib/plugin-catalogue'
import type { EncodedList, DirectoryEntry } from '@/lib/plugin-catalogue'

/**
 * The plugin data the browser loads, once a visit: the directory's list,
 * and the shard a plugin's page needs. Kept here, outside the islands, so
 * moving between plugin pages (which swaps the islands) never fetches or
 * parses either again. A failed load is forgotten, so the next try fetches.
 */

let list: Promise<Array<DirectoryEntry>> | null = null

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  return res.json() as Promise<T>
}

export function loadPluginList() {
  list ??= json<EncodedList>('/data/plugins.json')
    .then(decodeList)
    .catch((error: unknown) => {
      list = null
      throw error
    })
  return list
}

const shards = new Map<number, Promise<Array<PluginPage>>>()

/** A plugin and its related cards by its address under /plugins/. */
export async function loadPluginPage(path: string) {
  const key = pageShardOf(path)
  let shard = shards.get(key)
  if (!shard) {
    shard = json<Array<PluginPage>>(`/data/plugins/pages/${key}.json`)
    shards.set(key, shard)
    shard.catch(() => shards.delete(key))
  }
  return (await shard).find((page) => page.plugin.path === path) ?? null
}
