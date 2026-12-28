import type { PluginPage } from './plugins-data'
import { decodeList, shardOf } from '@/lib/plugin-catalogue'
import type { EncodedList } from '@/lib/plugin-catalogue'

const loads = new Map<string, Promise<unknown>>()

/** A data file, once a visit. A failed load is forgotten, so the next try
 *  fetches it again. */
export function loadOnce<T, R = T>(
  url: string,
  read = (data: T) => data as unknown as R,
) {
  let load = loads.get(url) as Promise<R> | undefined
  if (!load) {
    load = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`${url}: ${res.status}`)
      return read((await res.json()) as T)
    })
    loads.set(url, load)
    load.catch(() => loads.delete(url))
  }
  return load
}

export const loadPluginList = () =>
  loadOnce('/data/plugins.json', (list: EncodedList) => decodeList(list))

export async function loadPluginPage(path: string) {
  const pages = await loadOnce<PluginPage[]>(
    `/data/plugins/${shardOf(path)}.json`,
  )
  return pages.find((page) => page.plugin.path === path) ?? null
}
