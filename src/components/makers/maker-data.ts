import { makerKey } from '@/lib/makers'
import type { Maker } from '@/lib/makers'
import { shardOf } from '@/lib/plugin-catalogue'

/** The shards already fetched this visit, so moving between makers never
 *  loads one twice. A failed load is forgotten, so the next try fetches. */
const shards = new Map<string, Promise<Record<string, Maker>>>()

export async function loadMaker(login: string): Promise<Maker | null> {
  const key = makerKey(login)
  const shard = shardOf(key)
  let load = shards.get(shard)
  if (!load) {
    load = fetch(`/data/makers/${shard}.json`).then((res) => {
      if (!res.ok) throw new Error(`/data/makers/${shard}.json: ${res.status}`)
      return res.json() as Promise<Record<string, Maker>>
    })
    shards.set(shard, load)
    load.catch(() => shards.delete(shard))
  }
  return (await load)[key] ?? null
}
