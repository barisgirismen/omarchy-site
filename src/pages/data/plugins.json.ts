import type { APIRoute } from 'astro'
import { pluginList } from '../../astro/plugins-data'

export const prerender = true

/** The plugin directory's list, searched and filtered in the browser. */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(pluginList()), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
