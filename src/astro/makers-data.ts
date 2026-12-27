import biosJson from '../data/maker-bios.json'
import companiesJson from '../data/maker-companies.json'
import linksJson from '../data/maker-links.json'
import locationsJson from '../data/maker-locations.json'
import namesJson from '../data/maker-names.json'
import { pluginEntries, pluginRecords, similarEntries } from './plugins-data'
import { themes } from './themes-data'
import type { PluginRecord } from '../lib/plugin-catalogue'
import { shardOf } from '../lib/plugin-catalogue'
import {
  MAKER_ORDERS,
  WORK_SHOWN,
  makerKey,
  moreFrom,
  notIn,
  ownerOf,
  pluginWork,
  rankMakers,
} from '../lib/makers'
import type { Maker, MakerSummary, MakerWork } from '../lib/makers'

const bios: Record<string, string> = biosJson
const locations: Record<string, string> = locationsJson
const profileNames: Record<string, string> = namesJson
const companies: Record<string, string> = companiesJson
const profileLinks: Record<string, Maker['links']> = linksJson

let makers: Map<string, Maker> | null = null

/**
 * Every maker of a listed theme or a community plugin, by lowercased
 * login. Omarchy's own themes and built-in plugins have no maker here.
 * A maker's name is the one on their GitHub profile, or else the one most
 * of their plugins' bylines give (makerName), if it says more than the login.
 */
export function allMakers(): Map<string, Maker> {
  if (makers) return makers
  makers = new Map()
  const maker = (login: string) => {
    const key = makerKey(login)
    let found = makers!.get(key)
    if (!found) {
      found = {
        login,
        name: Object.hasOwn(profileNames, key) ? profileNames[key] : null,
        bio: Object.hasOwn(bios, key) ? bios[key] : undefined,
        location: Object.hasOwn(locations, key) ? locations[key] : undefined,
        company: Object.hasOwn(companies, key) ? companies[key] : undefined,
        links: Object.hasOwn(profileLinks, key) ? profileLinks[key] : undefined,
        themes: [],
        plugins: [],
      }
      makers!.set(key, found)
    }
    return found
  }
  for (const theme of themes) {
    if (theme.stock || !theme.author) continue
    maker(theme.author).themes.push(theme)
  }
  const entries = new Map(pluginEntries().map((p) => [p.id, p]))
  const names = new Map<string, Map<string, number>>()
  for (const record of pluginRecords()) {
    if (record.builtIn) continue
    const login = ownerOf(record.repo)
    const entry = entries.get(record.id)
    if (!login || !entry) continue
    const found = maker(login)
    found.plugins.push(entry)
    if (entry.credit) {
      const key = makerKey(login)
      const tally = names.get(key) ?? new Map<string, number>()
      tally.set(entry.credit, (tally.get(entry.credit) ?? 0) + 1)
      names.set(key, tally)
    }
  }
  for (const [key, tally] of names) {
    const [name] = [...tally].sort((a, b) => b[1] - a[1])[0]
    const found = makers.get(key)!
    if (makerKey(name) !== key) found.name ??= name
  }
  for (const found of makers.values()) {
    found.themes.sort(
      (a, b) => b.stars - a.stars || a.name.localeCompare(b.name),
    )
    found.plugins.sort(
      (a, b) =>
        b.hearts - a.hearts ||
        b.stars - a.stars ||
        a.name.localeCompare(b.name),
    )
  }
  return makers
}

/** The makers in shards by their login's hash, as /data/makers/<shard>.json,
 *  so a maker's page loads one small file. */
export function makerShards(): Map<string, Record<string, Maker>> {
  const shards = new Map<string, Record<string, Maker>>()
  const ranks = new Map(
    rankMakers(makerList(), 'stars', 'all').map(({ maker, rank }) => [
      makerKey(maker.login),
      rank,
    ]),
  )
  for (const [key, maker] of allMakers()) {
    const found = { ...maker, rank: ranks.get(key) ?? undefined }
    const shard = shardOf(key)
    if (!shards.has(shard)) shards.set(shard, {})
    shards.get(shard)![key] = found
  }
  return shards
}

/** The pictures of a maker's work, their most starred first. */
function workOf(maker: Maker): Array<MakerWork> {
  const themeWork = maker.themes.slice(0, WORK_SHOWN).map((theme) => ({
    stars: theme.stars,
    work: { theme: `${encodeURIComponent(theme.slug)}/${theme.commit}` },
  }))
  const pluginsWork = maker.plugins
    .filter((plugin) => plugin.thumb)
    .sort((a, b) => b.stars - a.stars || b.hearts - a.hearts)
    .slice(0, WORK_SHOWN)
    .map((plugin) => ({ stars: plugin.stars, work: pluginWork(plugin.thumb!) }))
  return [...themeWork, ...pluginsWork]
    .sort((a, b) => b.stars - a.stars)
    .map(({ work }) => work)
}

/** Every maker in brief, the most starred first, for /makers/. */
export function makerList(): Array<MakerSummary> {
  return [...allMakers().values()]
    .map((maker) => {
      const themeStars = maker.themes.reduce((sum, t) => sum + t.stars, 0)
      return {
        login: maker.login,
        name: maker.name,
        location: maker.location,
        themes: maker.themes.length,
        plugins: maker.plugins.length,
        stars: maker.plugins.reduce((sum, p) => sum + p.stars, themeStars),
        themeStars,
        hearts: maker.plugins.reduce((sum, p) => sum + p.hearts, 0),
        work: workOf(maker),
      }
    })
    .sort(MAKER_ORDERS.stars)
}

/** The same plugin and related cards whether the build or the browser draws them. */
export function pluginPage(plugin: PluginRecord) {
  const maker = plugin.builtIn ? null : ownerOf(plugin.repo)
  const more = moreFrom(maker ? allMakers().get(makerKey(maker)) : null, {
    plugin: plugin.id,
  })
  return { plugin, more, similar: notIn(similarEntries(plugin), more) }
}

export type PluginPage = ReturnType<typeof pluginPage>
