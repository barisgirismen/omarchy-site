import { decodeList, shardOf } from '@/lib/plugin-catalogue'
import type {
  EncodedList,
  PluginEntry,
  PluginRecord,
} from '@/lib/plugin-catalogue'

/**
 * The plugin data the browser loads, once a visit: the directory's list,
 * and the shard a plugin's page needs. Kept here, outside the islands, so
 * moving between plugin pages (which swaps the islands) never fetches or
 * parses either again. A failed load is forgotten, so the next try fetches.
 */

let list: Promise<Array<PluginEntry>> | null = null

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

const shards = new Map<string, Promise<Array<PluginRecord>>>()

const similarShards = new Map<
  string,
  Promise<Record<string, Array<PluginEntry>>>
>()

/** The plugins like the one at `path`, worked out with the site's build
 *  (/data/plugins/similar/<shard>.json). */
export async function loadSimilarPlugins(path: string) {
  const key = shardOf(path)
  let shard = similarShards.get(key)
  if (!shard) {
    shard = json<Record<string, Array<PluginEntry>>>(
      `/data/plugins/similar/${key}.json`,
    )
    similarShards.set(key, shard)
    shard.catch(() => similarShards.delete(key))
  }
  return (await shard)[path] ?? []
}

/** A plugin by its address under /plugins/, `<owner>/<name>`. */
export async function loadPluginRecord(path: string) {
  const key = shardOf(path)
  let shard = shards.get(key)
  if (!shard) {
    shard = json<Array<PluginRecord>>(`/data/plugins/${key}.json`)
    shards.set(key, shard)
    shard.catch(() => shards.delete(key))
  }
  return (await shard).find((p) => p.path === path) ?? null
}
