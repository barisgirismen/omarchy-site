import biosJson from '../data/maker-bios.json'
import linksJson from '../data/maker-links.json'
import locationsJson from '../data/maker-locations.json'
import { pluginEntries, pluginRecords } from './plugins-data'
import { themes } from './themes-data'
import { shardOf } from '../lib/plugin-catalogue'
import { makerKey, ownerOf } from '../lib/makers'
import type { Maker, MakerSummary } from '../lib/makers'

const bios: Record<string, string> = biosJson
const locations: Record<string, string> = locationsJson
const profileLinks: Record<string, Maker['links']> = linksJson

let makers: Map<string, Maker> | null = null

/**
 * Every maker of a listed theme or a community plugin, by lowercased
 * login. Omarchy's own themes and built-in plugins have no maker here.
 * A maker's name is the one most of their plugins' bylines give
 * (makerName), if it says more than the login.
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
        name: null,
        bio: Object.hasOwn(bios, key) ? bios[key] : undefined,
        location: Object.hasOwn(locations, key) ? locations[key] : undefined,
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
    if (entry.author) {
      const key = makerKey(login)
      const tally = names.get(key) ?? new Map<string, number>()
      tally.set(entry.author, (tally.get(entry.author) ?? 0) + 1)
      names.set(key, tally)
    }
  }
  for (const [key, tally] of names) {
    const [name] = [...tally].sort((a, b) => b[1] - a[1])[0]
    const found = makers.get(key)!
    if (makerKey(name) !== key) found.name = name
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
  for (const [key, found] of allMakers()) {
    const shard = shardOf(key)
    if (!shards.has(shard)) shards.set(shard, {})
    shards.get(shard)![key] = found
  }
  return shards
}

/** Every maker in brief, those who've made the most first, for /makers/. */
export function makerList(): Array<MakerSummary> {
  return [...allMakers().values()]
    .map((maker) => ({
      login: maker.login,
      name: maker.name,
      themes: maker.themes.length,
      plugins: maker.plugins.length,
      stars:
        maker.themes.reduce((sum, theme) => sum + theme.stars, 0) +
        maker.plugins.reduce((sum, plugin) => sum + plugin.stars, 0),
      hearts: maker.plugins.reduce((sum, plugin) => sum + plugin.hearts, 0),
    }))
    .sort(
      (a, b) =>
        b.themes + b.plugins - (a.themes + a.plugins) ||
        b.stars + b.hearts - (a.stars + a.hearts) ||
        a.login.localeCompare(b.login),
    )
}
