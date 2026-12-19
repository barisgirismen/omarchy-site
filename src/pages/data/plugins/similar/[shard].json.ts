import type { APIRoute } from 'astro'
import { pluginSimilarShards } from '../../../../astro/plugins-data'
import type { PluginEntry } from '../../../../lib/plugin-catalogue'

export const prerender = true

export function getStaticPaths() {
  return [...pluginSimilarShards()].map(([shard, similar]) => ({
    params: { shard },
    props: { similar },
  }))
}

/** The plugins like each plugin whose address hashes to this shard, by
 *  address, for the plugin pages rendered in the browser. */
export const GET: APIRoute<{
  similar: Record<string, Array<PluginEntry>>
}> = ({ props }) =>
  new Response(JSON.stringify(props.similar), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
