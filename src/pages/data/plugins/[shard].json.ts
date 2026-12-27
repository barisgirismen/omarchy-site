import type { APIRoute } from 'astro'
import { pluginShards } from '../../../astro/plugins-data'
import type { PluginRecord } from '../../../lib/plugin-catalogue'

export const prerender = true

export function getStaticPaths() {
  return [...pluginShards()].map(([shard, plugins]) => ({
    params: { shard },
    props: { plugins },
  }))
}

/** Every field of the plugins whose ids hash to this shard, for the plugin
 *  pages rendered in the browser (/plugins/view/?id=…). */
export const GET: APIRoute<{ plugins: Array<PluginRecord> }> = ({ props }) =>
  new Response(JSON.stringify(props.plugins), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
