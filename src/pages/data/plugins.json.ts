import type { APIRoute } from 'astro'
import { pluginList } from '../../astro/plugins-data'

export const prerender = true

export const GET: APIRoute = () => Response.json(pluginList())
