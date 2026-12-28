import type { APIRoute } from 'astro'
import { makerList } from '../../astro/makers-data'

export const prerender = true

export const GET: APIRoute = () => Response.json(makerList)
