import type { APIRoute } from 'astro'
import { makerShards } from '../../../astro/makers-data'
import type { Maker } from '../../../lib/makers'

export const prerender = true

export function getStaticPaths() {
  return [...makerShards()].map(([shard, makers]) => ({
    params: { shard },
    props: { makers },
  }))
}

/** The makers whose lowercased logins hash to this shard, with their
 *  themes and plugins, for the maker pages (/makers/view/?login=…). */
export const GET: APIRoute<{ makers: Record<string, Maker> }> = ({ props }) =>
  new Response(JSON.stringify(props.makers), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
