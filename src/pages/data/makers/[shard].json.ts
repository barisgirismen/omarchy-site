import type { APIRoute } from 'astro'
import { makerShards } from '../../../astro/makers-data'
import type { Maker } from '../../../lib/makers'

export const prerender = true

export const getStaticPaths = () =>
  makerShards().map((makers, shard) => ({
    params: { shard: String(shard) },
    props: { makers },
  }))

export const GET: APIRoute<{ makers: Record<string, Maker> }> = ({ props }) =>
  Response.json(props.makers)
