import { FEATURED_PLUGIN_IDS } from './featured-plugins.ts'
import { ownerOf } from './makers.ts'

/**
 * The plugin directory's data and the rules for querying it, shared by the
 * build (which renders each listing's first page and writes the data files)
 * and the browser (which answers every search and filter after that).
 *
 * src/data/plugins.json is the marketplace's catalogue, cut down by
 * scripts/lib/plugin-snapshot.mjs. The directory reads /data/plugins.json,
 * individual pages /data/plugins/pages/<shard>.json. The Worker and older
 * tabs still read the original /data/plugins/<shard>.json files.
 */

/** A plugin as src/data/plugins.json keeps it. Absent fields are empty. */
export type PluginRecord = {
  id: string
  name: string
  description?: string
  author?: string
  category: string
  kind?: string
  tags?: Array<string>
  stars?: number
  version?: string
  license?: string
  builtIn?: boolean
  suite?: boolean
  verified?: boolean
  snapshotVerified?: boolean
  updateUnverified?: boolean
  status?: string
  command?: string
  commandLabel?: string
  note?: string
  repo?: string
  source?: string
  listingCommit?: string
  listingAt?: string
  upstreamCommit?: string
  addedAt?: string
  updatedAt?: string
  /** The stem of the marketplace's `<stem>-card.webp` and `-detail.webp`. */
  preview?: string
  /** A card image's own path: on this site (/images/...) or the marketplace's. */
  thumb?: string
  image?: string
  imageW?: number
  imageH?: number
  accent?: string
  initials?: string
  /** The marketplace's anonymous counts, from src/data/plugin-stats.json. */
  views?: number
  copies?: number
  hearts?: number
  /** Its address under /plugins/, as `<owner>/<name>` (pluginPaths). */
  path?: string
}

/** What a row in the directory shows and a filter reads. */
export type PluginEntry = {
  id: string
  name: string
  description: string
  /** Who made it: the login that owns its repository, the one name every
   *  maker has, or Omarchy for a built-in one. */
  author: string | null
  /** The name its byline gives, where that isn't the login, for search. */
  credit: string | null
  category: string
  kind: string | null
  tags: Array<string>
  stars: number
  verified: boolean
  builtIn: boolean
  /** Installs with one command from the marketplace. */
  installable: boolean
  addedAt: string | null
  updatedAt: string | null
  thumb: string | null
  accent: string | null
  initials: string | null
  views: number
  copies: number
  hearts: number
  /** Its address under /plugins/, as `<owner>/<name>` (pluginPaths). */
  path: string
}

/** Where the marketplace serves its images. */
export const MARKETPLACE_ASSETS = 'https://plugins.omarchy.org/'
export const MARKETPLACE_REPO =
  'https://github.com/omacom/omarchy-plugin-marketplace'

const asset = (path: string) =>
  path.startsWith('/') ? path : `${MARKETPLACE_ASSETS}${path}`

export function thumbUrl(p: PluginRecord): string | null {
  if (p.thumb) return asset(p.thumb)
  return p.preview
    ? `${MARKETPLACE_ASSETS}assets/img/plugins/${p.preview}-card.webp`
    : null
}

export function imageUrl(p: PluginRecord): string | null {
  if (p.image) return asset(p.image)
  return p.preview
    ? `${MARKETPLACE_ASSETS}assets/img/plugins/${p.preview}-detail.webp`
    : null
}

/** The marketplace's categories for community plugins, in its own order of
 *  listing; built-in plugins keep categories of their own. */
export const CATEGORIES = [
  'Widgets',
  'Productivity',
  'System',
  'Hardware',
  'Desktop',
  'Appearance',
  'Developer Tools',
  'Kids',
  'Other',
] as const

export const categorySlug = (category: string) =>
  category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Plugins with a page of their own in the build: the built-in ones and the
 *  homepage's. Every other plugin's page is rendered in the browser. */
export const hasStaticPage = (p: { id: string; builtIn?: boolean }) =>
  Boolean(p.builtIn) || FEATURED_PLUGIN_IDS.includes(p.id)

/** A plugin's page: /plugins/<owner>/<name>/, whether the build made it or
 *  it's drawn in the browser (src/pages/404.astro, src/lib/clean-routes.ts). */
export const pluginHref = (p: { path: string }) => `/plugins/${p.path}/`

/** Who a plugin is listed under: the GitHub account that owns its
 *  repository, lowercased, or omarchy for the built-in plugins. */
export function pluginOwner(p: { repo?: string; builtIn?: boolean }) {
  if (p.builtIn) return 'omarchy'
  const login = /^https:\/\/github\.com\/([^/]+)\//i.exec(p.repo ?? '')?.[1]
  return login ? login.toLowerCase() : 'unknown'
}

/** A name as an address segment: lowercase letters, digits and hyphens. */
export function addressSlug(name: string) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** What an address under /plugins/<owner>/ already says, so a plugin's
 *  name leaves it off. A leading plugin- stays: plugin-manager means more
 *  than manager. */
const REDUNDANT = [
  /^omarchy-/,
  /-(?:for|in|on|by|with)-omarchy$/,
  /-omarchy$/,
  /-plugin$/,
]

/** A plugin's name less its owner's and the words the address repeats. */
function shortName(slug: string, owner: string) {
  let name = slug
  if (name.startsWith(`${owner}-`) && name.length > owner.length + 1)
    name = name.slice(owner.length + 1)
  for (const extra of REDUNDANT) {
    const trimmed = name.replace(extra, '')
    if (trimmed) name = trimmed
  }
  return name
}

/**
 * Every plugin's address under /plugins/, `<owner>/<name>`, by id: its
 * owner's login and its own name, less what the address says already
 * (shortName), so /plugins/letsfg/flights/ rather than its id. Two plugins of one owner with the same name are told apart by
 * the order they were listed in: the later one gets -2, -3 and so on.
 */
export function pluginPaths(
  records: ReadonlyArray<
    Pick<PluginRecord, 'id' | 'name' | 'repo' | 'builtIn' | 'addedAt'>
  >,
): Map<string, string> {
  const paths = new Map<string, string>()
  const taken = new Set<string>()
  const ordered = [...records].sort(
    (a, b) =>
      (a.addedAt ?? '').localeCompare(b.addedAt ?? '') ||
      a.id.localeCompare(b.id),
  )
  for (const p of ordered) {
    const owner = pluginOwner(p)
    const slug =
      addressSlug(p.name) ||
      addressSlug(p.id.split('.').at(-1) ?? '') ||
      'plugin'
    // The address says whose plugin it is and that it's Omarchy's, so the
    // name leaves both off: LetsFG Flights by letsfg is
    // /plugins/letsfg/flights/, Proton Drive for Omarchy is proton-drive.
    // If that name is taken already, the full one is kept.
    const short = shortName(slug, owner)
    const base = taken.has(`${owner}/${short}`) ? slug : short
    let name = base
    for (let n = 2; taken.has(`${owner}/${name}`); n++) name = `${base}-${n}`
    taken.add(`${owner}/${name}`)
    paths.set(p.id, `${owner}/${name}`)
  }
  return paths
}

export const SHARDS = 64

function fnv1a(id: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** The Worker also uses these 64 shards for page titles. */
export function shardOf(id: string): string {
  return (fnv1a(id) % SHARDS).toString(16).padStart(2, '0')
}

/** A handful of complete pages per request, within the host's file limit. */
export const PAGE_SHARDS = 512
export const pageShardOf = (path: string) => fnv1a(path) % PAGE_SHARDS

/**
 * Who made a plugin, as its byline names them. Its author is free text,
 * which often goes on to a handle, an email address, co-makers or whose
 * work it's based on, so the name is what comes before any of those, or
 * the login that owns its repository when that leaves no name. The plugin's
 * details give the author whole.
 */
export function makerName(
  p: Pick<PluginRecord, 'author' | 'repo'>,
): string | null {
  if (!p.author) return null
  const login = ownerOf(p.repo)
  const name = p.author
    .split(/[(<;]|, | based on| (?:and|&) (?:\S+ )?contributors/i)[0]
    .trim()
  // In a list of makers that includes the owner, the first isn't the owner.
  const parts = p.author.split(',').map((part) => part.trim().toLowerCase())
  const listed =
    login !== null && parts.length > 1 && parts.includes(login.toLowerCase())
  return name.length >= 2 && name.length <= 40 && !name.includes('@') && !listed
    ? name
    : login
}

export function toEntry(p: PluginRecord): PluginEntry {
  const author = p.builtIn ? 'Omarchy' : (ownerOf(p.repo) ?? makerName(p))
  const credit = p.builtIn ? null : makerName(p)
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? '',
    author,
    credit: credit === author ? null : credit,
    category: p.category,
    kind: p.kind ?? null,
    tags: p.tags ?? [],
    stars: p.stars ?? 0,
    verified: Boolean(p.verified),
    builtIn: Boolean(p.builtIn),
    installable: !p.builtIn && Boolean(p.command),
    addedAt: p.addedAt ?? null,
    updatedAt: p.updatedAt ?? null,
    thumb: thumbUrl(p),
    accent: p.accent ?? null,
    initials: p.initials ?? null,
    views: p.views ?? 0,
    copies: p.copies ?? 0,
    hearts: p.hearts ?? 0,
    path: p.path ?? p.id,
  }
}

// ----------------------------------------------------------------- the list

/** The list as it travels: repeated words once each, every plugin a row of
 *  columns, and thumbnails by their stem. A third the size of the objects. */
export type EncodedList = {
  generatedAt: string | null
  words: Array<string>
  rows: Array<
    [
      id: string,
      name: string,
      description: string,
      author: number,
      category: number,
      kind: number,
      tags: Array<number>,
      stars: number,
      flags: number,
      addedAt: string,
      updatedAt: string,
      thumb: string,
      accent: number,
      initials: string,
      views: number,
      copies: number,
      hearts: number,
      path: string,
      credit: number,
    ]
  >
}

const IS_VERIFIED = 1
const IS_BUILT_IN = 2
const IS_INSTALLABLE = 4
const THUMB_PREFIX = `${MARKETPLACE_ASSETS}assets/img/plugins/`
const THUMB_SUFFIX = '-card.webp'

export function encodeList(
  records: Array<PluginRecord>,
  generatedAt: string | null,
): EncodedList {
  const words: Array<string> = ['']
  const index = new Map([['', 0]])
  const word = (value: string | null) => {
    const key = value ?? ''
    let at = index.get(key)
    if (at === undefined) {
      at = words.push(key) - 1
      index.set(key, at)
    }
    return at
  }
  const rows = records.map((record) => {
    const p = toEntry(record)
    const thumb =
      p.thumb?.startsWith(THUMB_PREFIX) && p.thumb.endsWith(THUMB_SUFFIX)
        ? p.thumb.slice(THUMB_PREFIX.length, -THUMB_SUFFIX.length)
        : (p.thumb ?? '')
    return [
      p.id,
      p.name,
      p.description,
      word(p.author),
      word(p.category),
      word(p.kind),
      p.tags.map(word),
      p.stars,
      (p.verified ? IS_VERIFIED : 0) |
        (p.builtIn ? IS_BUILT_IN : 0) |
        (p.installable ? IS_INSTALLABLE : 0),
      p.addedAt ?? '',
      p.updatedAt ?? '',
      thumb,
      word(p.accent),
      p.initials ?? '',
      p.views,
      p.copies,
      p.hearts,
      p.path,
      word(p.credit),
    ] satisfies EncodedList['rows'][number]
  })
  return { generatedAt, words, rows }
}

export function decodeList(list: EncodedList): Array<PluginEntry> {
  const w = (i: number) => list.words[i] || null
  return list.rows.map(
    ([
      id,
      name,
      description,
      author,
      category,
      kind,
      tags,
      stars,
      flags,
      addedAt,
      updatedAt,
      thumb,
      accent,
      initials,
      views,
      copies,
      hearts,
      path,
      credit,
    ]) => ({
      id,
      name,
      description,
      author: w(author),
      credit: w(credit),
      category: w(category) ?? 'Other',
      kind: w(kind),
      tags: tags.map((t) => list.words[t]),
      stars,
      verified: Boolean(flags & IS_VERIFIED),
      builtIn: Boolean(flags & IS_BUILT_IN),
      installable: Boolean(flags & IS_INSTALLABLE),
      addedAt: addedAt || null,
      updatedAt: updatedAt || null,
      thumb: !thumb
        ? null
        : thumb.includes('/')
          ? thumb
          : `${THUMB_PREFIX}${thumb}${THUMB_SUFFIX}`,
      accent: w(accent),
      initials: initials || null,
      views,
      copies,
      hearts,
      path,
    }),
  )
}

// ---------------------------------------------------------------- querying

export type PluginSort = 'popular' | 'newest' | 'updated' | 'name'

export const SORTS: Array<PluginSort> = ['popular', 'newest', 'updated', 'name']

/** The plugins that come with Omarchy, kept apart from the community's. */
export const BUILT_IN = 'built-in'

/** Everything a listing is, as its address carries it:
 *  /plugins/?q=…&category=…&sort=…&tag=…&verified=1&install=1 */
export type PluginQuery = {
  q: string
  /** A category's slug, BUILT_IN, or null for every community plugin. */
  category: string | null
  sort: PluginSort
  verified: boolean
  installable: boolean
  tag: string | null
}

export const EMPTY_QUERY: PluginQuery = {
  q: '',
  category: null,
  sort: 'popular',
  verified: false,
  installable: false,
  tag: null,
}

/** How many plugins a listing shows at first, and adds with each "Show more". */
export const PAGE_SIZE = 48

/** The query an address carries. Unknown values fall back to the defaults. */
export function readQuery(search: string): PluginQuery {
  const params = new URLSearchParams(search)
  const sort = params.get('sort') as PluginSort | null
  const category = params.get('category')
  return {
    q: (params.get('q') ?? '').slice(0, 160),
    category: [BUILT_IN, ...CATEGORIES.map(categorySlug)].includes(
      category ?? '',
    )
      ? category
      : null,
    sort: sort && SORTS.includes(sort) ? sort : 'popular',
    verified: params.get('verified') === '1',
    installable: params.get('install') === '1',
    tag: params.get('tag') || null,
  }
}

/** The address's search for a query, defaults left out: `?tag=media`. */
export function writeQuery(query: PluginQuery): string {
  const params = new URLSearchParams()
  if (query.q.trim()) params.set('q', query.q)
  if (query.category) params.set('category', query.category)
  if (query.sort !== 'popular') params.set('sort', query.sort)
  if (query.tag) params.set('tag', query.tag)
  if (query.verified) params.set('verified', '1')
  if (query.installable) params.set('install', '1')
  const search = params.toString()
  return search ? `?${search}` : ''
}

export const isEmptyQuery = (query: PluginQuery) => writeQuery(query) === ''

/** Whether a plugin is in a listing's collection: a category, the built-in
 *  plugins, or (with none chosen) every community plugin. */
export const inCategory = (category: string | null) => (p: PluginEntry) =>
  category === BUILT_IN
    ? p.builtIn
    : !p.builtIn && (!category || categorySlug(p.category) === category)

const haystacks = new WeakMap<PluginEntry, string>()
const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

function haystack(p: PluginEntry) {
  let text = haystacks.get(p)
  if (text === undefined) {
    text = fold(
      `${p.name}\n${p.author ?? ''}\n${p.credit ?? ''}\n${p.tags.join(' ')}\n${p.description}`,
    )
    haystacks.set(p, text)
  }
  return text
}

/** 2 when every term is in a plugin's name, 1 when every term is somewhere
 *  in its name, author, tags or description, 0 when one is missing. */
function match(p: PluginEntry, terms: Array<string>) {
  const text = haystack(p)
  if (!terms.every((term) => text.includes(term))) return 0
  const name = fold(p.name)
  return terms.every((term) => name.includes(term)) ? 2 : 1
}

const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare
const ORDERS: Record<PluginSort, (a: PluginEntry, b: PluginEntry) => number> = {
  popular: (a, b) => b.stars - a.stars || byName(a.name, b.name),
  newest: (a, b) =>
    (b.addedAt ?? '').localeCompare(a.addedAt ?? '') || b.stars - a.stars,
  updated: (a, b) =>
    (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '') || b.stars - a.stars,
  name: (a, b) => byName(a.name, b.name),
}

/** Filtering keeps the order, so each list only needs one sort per choice. */
const sorted = new WeakMap<
  Array<PluginEntry>,
  Partial<Record<PluginSort, Array<PluginEntry>>>
>()
function inOrder(all: Array<PluginEntry>, sort: PluginSort) {
  const orders = sorted.get(all) ?? {}
  sorted.set(all, orders)
  return (orders[sort] ??= [...all].sort(ORDERS[sort]))
}

/** How many tags the Refine column offers: the most used in the listing. */
export const TOP_TAGS = 12

export type Facets = {
  verified: number
  installable: number
  tags: Array<[string, number]>
}

export type PluginListing = {
  /** Every match, in order; the page shows as many as it has room for. */
  items: Array<PluginEntry>
  facets: Facets
}

/**
 * A listing's plugins, in order, and the counts its Refine column shows.
 * Each filter's count is taken with every other filter applied but not
 * itself, so it says what choosing it would leave. A search keeps the
 * chosen order, with the plugins named after it ahead of the rest.
 */
export function queryPlugins(
  all: Array<PluginEntry>,
  query: PluginQuery,
): PluginListing {
  const terms = fold(query.q).trim().split(/\s+/).filter(Boolean)
  const inCollection = inCategory(query.category)
  const pass = {
    verified: (p: PluginEntry) => !query.verified || p.verified,
    installable: (p: PluginEntry) => !query.installable || p.installable,
    tag: (p: PluginEntry) => !query.tag || p.tags.includes(query.tag),
  }
  const keys = Object.keys(pass) as Array<keyof typeof pass>
  const except = (skip: keyof typeof pass) => (p: PluginEntry) =>
    keys.every((key) => key === skip || pass[key](p))

  const tags = new Map<string, number>()
  const facets: Facets = {
    verified: 0,
    installable: 0,
    tags: [],
  }
  const named: Array<PluginEntry> = []
  const items: Array<PluginEntry> = []
  for (const p of inOrder(all, query.sort)) {
    if (!inCollection(p)) continue
    const found = terms.length ? match(p, terms) : 1
    if (!found) continue

    if (except('verified')(p) && p.verified) facets.verified++
    if (except('installable')(p) && p.installable) facets.installable++
    if (except('tag')(p))
      for (const tag of p.tags) tags.set(tag, (tags.get(tag) ?? 0) + 1)
    if (!keys.every((key) => pass[key](p))) continue
    if (found === 2) named.push(p)
    else items.push(p)
  }
  facets.tags = [...tags]
    .sort((a, b) => b[1] - a[1] || byName(a[0], b[0]))
    .slice(0, TOP_TAGS)
  // The tag chosen stays offered, even when it isn't among the most used.
  if (query.tag && !facets.tags.some(([tag]) => tag === query.tag))
    facets.tags.push([query.tag, tags.get(query.tag) ?? 0])

  return { items: named.length ? named.concat(items) : items, facets }
}

/** Tags nearly every plugin has, which say nothing about how alike two are. */
const COMMON_TAGS = new Set(['bar', 'quickshell', 'bar-widget'])

// Within a catalogue, plugins with the same kind and tags in a category
// share a ranking. Keep one spare so each can leave itself out.
type Rankings = Map<string, Array<PluginEntry>>
const rankings = new WeakMap<Array<PluginEntry>, Rankings>()

/**
 * The plugins most like one: from the same category, ranked by the tags
 * they share with it (a tag few plugins have counts for more), then the
 * same kind, then stars.
 */
export function similarPlugins(
  plugin: PluginEntry,
  all: Array<PluginEntry>,
  count = 6,
): Array<PluginEntry> {
  const cache: Rankings = rankings.get(all) ?? new Map()
  rankings.set(all, cache)
  const { builtIn, category, kind, tags } = plugin
  const key = JSON.stringify([builtIn, category, kind, tags, count])
  const ranked = cache.get(key) ?? rankSimilar(plugin, all, count + 1)
  cache.set(key, ranked)
  return ranked.filter((p) => p.id !== plugin.id).slice(0, count)
}

function rankSimilar(
  plugin: PluginEntry,
  all: Array<PluginEntry>,
  count: number,
) {
  const pool = all.filter(
    (p) => p.builtIn === plugin.builtIn && p.category === plugin.category,
  )
  const used = new Map<string, number>()
  for (const p of pool) {
    if (p.id === plugin.id) continue
    for (const tag of p.tags) used.set(tag, (used.get(tag) ?? 0) + 1)
  }
  const score = (p: PluginEntry) =>
    plugin.tags.reduce(
      (total, tag) =>
        p.tags.includes(tag)
          ? total +
            (COMMON_TAGS.has(tag)
              ? 0.1
              : 1 / Math.log2(2 + (used.get(tag) ?? 0)))
          : total,
      0,
    ) + (p.kind && p.kind === plugin.kind ? 0.05 : 0)
  return pool
    .map((p) => [p, score(p)] as const)
    .sort((a, b) => b[1] - a[1] || b[0].stars - a[0].stars)
    .slice(0, count)
    .map(([p]) => p)
}
