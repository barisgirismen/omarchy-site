import type { APIRoute } from 'astro'
import { pluginPage } from '../../../../astro/makers-data'
import type { PluginPage } from '../../../../astro/makers-data'
import { pluginRecords } from '../../../../astro/plugins-data'
import { PAGE_SHARDS, pageShardOf } from '../../../../lib/plugin-catalogue'

export const prerender = true

export function getStaticPaths() {
  // Even an empty shard answers, so a missing plugin is distinct from a failed load.
  const shards = Array.from(
    { length: PAGE_SHARDS },
    (): Array<PluginPage> => [],
  )
  for (const plugin of pluginRecords()) {
    shards[pageShardOf(plugin.path!)].push(pluginPage(plugin))
  }
  return shards.map((pages, shard) => ({
    params: { shard: String(shard) },
    props: { pages },
  }))
}

export const GET: APIRoute<{ pages: Array<PluginPage> }> = ({ props }) =>
  Response.json(props.pages)
