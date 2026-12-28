import type { PluginPage } from './makers-data'
import { MAKER_SHARDS, makerKey } from '@/lib/makers'
import type { Maker, MakerSummary } from '@/lib/makers'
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
    load = fetch(url, { signal: AbortSignal.timeout(30000) }).then(
      async (res) => {
        if (!res.ok) throw new Error(`${url}: ${res.status}`)
        return read((await res.json()) as T)
      },
    )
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
    (pages) => {
      if (
        !Array.isArray(pages) ||
        !pages.every(
          ({ plugin, similar }) =>
            typeof plugin?.path === 'string' &&
            typeof plugin.name === 'string' &&
            typeof plugin.category === 'string' &&
            Array.isArray(similar) &&
            similar.every(
              (card: PluginPage['similar'][number]) =>
                typeof card?.name === 'string' && typeof card.path === 'string',
            ),
        )
      )
        throw new Error('Invalid plugin pages')
      return pages
    },
  )
  return pages.find((page) => page.plugin.path === path) ?? null
}

export const loadMakers = () => loadOnce<MakerSummary[]>('/data/makers.json')

export async function loadMaker(login: string) {
  const key = makerKey(login)
  const makers = await loadOnce<Record<string, Maker>>(
    `/data/makers/${shardOf(key, MAKER_SHARDS)}.json`,
  )
  return makers[key] ?? null
}
