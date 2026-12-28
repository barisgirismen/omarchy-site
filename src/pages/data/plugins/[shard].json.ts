import type { APIRoute } from 'astro'
import { pluginPage } from '../../../astro/makers-data'
import type { PluginPage } from '../../../astro/makers-data'
import { pluginRecords } from '../../../astro/plugins-data'
import { PAGE_SHARDS, shardOf } from '../../../lib/plugin-catalogue'

export const prerender = true

export function getStaticPaths() {
  // An empty one too, so a missing plugin isn't taken for a failed load.
  const shards = Array.from({ length: PAGE_SHARDS }, (): PluginPage[] => [])
  for (const plugin of pluginRecords)
    shards[shardOf(plugin.path!)].push(pluginPage(plugin))
  return shards.map((pages, shard) => ({
    params: { shard: String(shard) },
    props: { pages },
  }))
}

export const GET: APIRoute<{ pages: PluginPage[] }> = ({ props }) =>
  Response.json(props.pages)
