import type { APIRoute } from 'astro'
import { makerList } from '../../astro/makers-data'

export const prerender = true

/** Every maker in brief, for /makers/ to search. */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(makerList()), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
