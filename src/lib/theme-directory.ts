/**
 * The theme directory: the themes Omarchy ships and the ones the theme
 * registry lists (snapshotted by scripts/refresh-data.mjs into
 * src/data/themes.json and src/data/theme-details.json), and how the
 * directory narrows and orders them. Plain functions, so the page renders
 * the same list on the server that the filters then work on.
 */

export const THEMES_CDN = 'https://cdn.themes.omarchy.org'
export const REGISTRY_URL = 'https://github.com/omacom/omarchy-theme-registry'
/** Where a theme is submitted: the registry's issue form. */
export const SUBMIT_THEME_URL = `${REGISTRY_URL}/issues/new?template=submit-theme.yml`

export type Mode = 'dark' | 'light'
export type Hue =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'teal'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'white'
  | 'gray'
  | 'black'

/** A theme as the directory lists it (src/data/themes.json). */
export type ThemeCard = {
  slug: string
  name: string
  author: string | null
  /** The author's name, where their GitHub profile gives one. */
  authorName?: string
  mode: Mode
  hue: Hue
  tags: string[]
  stars: number
  /** The day the registry listed it; none for the themes Omarchy ships. */
  added: string | null
  featured?: boolean
  /** One of its wallpapers is a video. */
  video?: boolean
  /** Ships with Omarchy, rather than listed in the registry. */
  stock?: boolean
  /** Its GitHub description, for search. */
  description: string
  /** The commit the registry validated, which names a listed theme's
   *  preview on the CDN. */
  commit?: string
  /** A stock theme's preview, at one size. */
  preview?: string
  /** The preview's own ground color, shown while it loads. */
  ground: string | null
  /** Accent, background, foreground and the six terminal colors. */
  strip: string[]
  /** Its address under /themes/, as `<owner>/<name>` (themePaths). */
  path?: string
}

/** The rest of a theme's page (src/data/theme-details.json). */
export type ThemeDetails = {
  repo: string
  license: string | null
  colors: Partial<Record<PaletteKey, string>>
  wallpapers: {
    base: string
    images: string[]
    videos: string[]
    bytes: number
  } | null
  updated: string | null
}

export const PALETTE_ROWS = [
  ['accent', 'background', 'foreground'],
  ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'],
  [
    'bright_red',
    'bright_yellow',
    'bright_green',
    'bright_cyan',
    'bright_blue',
    'bright_magenta',
  ],
] as const
export type PaletteKey = (typeof PALETTE_ROWS)[number][number]

/** The registry's hue buckets, in spectral order, with its gray split in
 *  three by the theme's background (see shadeOf). */
export const HUES: Hue[] = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'white',
  'gray',
  'black',
]

/** A swatch for each bucket, the colors themes.omarchy.org uses for them. */
export const HUE_SWATCHES: Record<Hue, string> = {
  red: 'oklch(0.723 0.159 10.276)',
  orange: 'oklch(0.787 0.137 50.557)',
  yellow: 'oklch(0.784 0.106 75.428)',
  green: 'oklch(0.795 0.139 130.136)',
  teal: 'oklch(0.754 0.124 213.177)',
  blue: 'oklch(0.719 0.132 264.202)',
  purple: 'oklch(0.751 0.134 299.499)',
  pink: 'oklch(0.861 0.083 336.18)',
  white: 'oklch(0.98 0 0)',
  gray: 'oklch(0.684 0.038 269.721)',
  black: 'oklch(0.16 0 0)',
}

/**
 * The registry puts a theme whose accent has next to no color in its gray
 * bucket, which mixes the white themes with the black ones. Split by the
 * theme's background instead: a light theme on all but white is white, a
 * dark one on all but black is black, and the rest (a dark gray ground, a
 * navy one, a tan one) stay gray. Grounds with a tint (more than 5% between
 * their channels) are never white or black.
 */
export function shadeOf(hue: Hue, background: string | undefined): Hue {
  if (hue !== 'gray' || !background || !/^#[0-9a-f]{6}$/i.test(background))
    return hue
  const n = Number.parseInt(background.slice(1), 16)
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(
    (c) => c / 255,
  )
  if (Math.max(...channels) - Math.min(...channels) > 0.05) return hue
  const [r, g, b] = channels.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  )
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  if (luminance > 0.85) return 'white'
  if (luminance < 0.01) return 'black'
  return hue
}

export type Collection = 'all' | 'featured' | 'stock' | 'new'
export const COLLECTIONS: Collection[] = ['all', 'featured', 'stock', 'new']
export type Sort = 'popular' | 'new' | 'name'
export const SORTS: Sort[] = ['popular', 'new', 'name']

/** What the directory shows: a collection, narrowed and ordered. Each
 *  field is a URL parameter of the same name, so a view can be shared;
 *  hues and tags are lists, any of which may match. */
export type ThemeQuery = {
  collection: Collection
  q: string
  mode: Mode | null
  hue: Hue[]
  tag: string[]
  video: boolean
  author: string | null
  sort: Sort
}

export const DEFAULT_QUERY: ThemeQuery = {
  collection: 'all',
  q: '',
  mode: null,
  hue: [],
  tag: [],
  video: false,
  author: null,
  sort: 'popular',
}

const list = (value: string | null) =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)

/** Read a query from URL parameters, ignoring anything it can't use. */
export function parseQuery(search: string | URLSearchParams): ThemeQuery {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search
  const pick = <T extends string>(value: string | null, from: readonly T[]) =>
    from.includes(value as T) ? (value as T) : null
  return {
    collection: pick(params.get('collection'), COLLECTIONS) ?? 'all',
    q: (params.get('q') ?? '').trim().slice(0, 100),
    mode: pick(params.get('mode'), ['dark', 'light'] as const),
    hue: HUES.filter((hue) => list(params.get('hue')).includes(hue)),
    tag: [...new Set(list(params.get('tag')).map((tag) => tag.slice(0, 60)))],
    video: params.get('video') === '1',
    author: params.get('author')?.trim().slice(0, 60) || null,
    sort: pick(params.get('sort'), SORTS) ?? 'popular',
  }
}

/** The URL parameters for a query: only what differs from the default. */
export function queryString(query: ThemeQuery): string {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  if (query.collection !== 'all') params.set('collection', query.collection)
  if (query.mode) params.set('mode', query.mode)
  if (query.hue.length) params.set('hue', query.hue.join(','))
  if (query.tag.length) params.set('tag', query.tag.join(','))
  if (query.video) params.set('video', '1')
  if (query.author) params.set('author', query.author)
  if (query.sort !== 'popular') params.set('sort', query.sort)
  const text = params.toString().replaceAll('%2C', ',')
  return text ? `?${text}` : ''
}

/** A link to the directory showing one thing: an author's themes, say. */
export const directoryHref = (change: Partial<ThemeQuery>) =>
  `/themes/${queryString({ ...DEFAULT_QUERY, ...change })}`

/** Whether anything narrows the collection (sorting doesn't). */
export const isRefined = (query: ThemeQuery) =>
  Boolean(
    query.q ||
    query.mode ||
    query.hue.length ||
    query.tag.length ||
    query.video ||
    query.author,
  )

/** Lowercase, without accents, for matching what someone types. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Days the registry listed many themes at once are imports from older
 *  lists, not new themes. */
const IMPORT_DAY = 100
/** How far back "New this month" reaches. */
const NEW_DAYS = 30

/**
 * The themes listed in the month before the catalog was published, leaving
 * out the days it imported older lists in bulk. Reckoned from the
 * catalog's date rather than today's, so the page the server renders and
 * the one the browser filters agree.
 */
export function newThemes(themes: ThemeCard[], generatedAt: string | null) {
  if (!generatedAt) return new Set<string>()
  const since = new Date(
    Date.parse(generatedAt) - NEW_DAYS * 864e5,
  ).toISOString()
  const perDay = new Map<string, number>()
  for (const theme of themes)
    if (theme.added) perDay.set(theme.added, (perDay.get(theme.added) ?? 0) + 1)
  return new Set(
    themes
      .filter(
        (theme) =>
          theme.added &&
          theme.added >= since.slice(0, 10) &&
          (perDay.get(theme.added) ?? 0) <= IMPORT_DAY,
      )
      .map((theme) => theme.slug),
  )
}

export type Directory = {
  themes: ThemeCard[]
  /** The slugs "New this month" holds (newThemes). */
  fresh: Set<string>
}

function inCollection(theme: ThemeCard, set: Collection, fresh: Set<string>) {
  if (set === 'stock') return Boolean(theme.stock)
  if (set === 'featured') return Boolean(theme.featured)
  if (set === 'new') return fresh.has(theme.slug)
  return true
}

/** Whether a search matches a theme's name, author, tags or description.
 *  Every word has to match somewhere. */
export function matches(theme: ThemeCard, q: string) {
  const words = fold(q).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const haystack = fold(
    [
      theme.name,
      theme.slug,
      theme.author ?? '',
      theme.authorName ?? '',
      theme.description,
      ...theme.tags,
    ].join(' '),
  )
  return words.every((word) => haystack.includes(word))
}

type Refinement = Pick<ThemeQuery, 'mode' | 'hue' | 'tag' | 'video'>

function narrow(
  { themes, fresh }: Directory,
  query: ThemeQuery,
  keep: Refinement,
) {
  const author = query.author?.toLowerCase()
  return themes.filter(
    (theme) =>
      inCollection(theme, query.collection, fresh) &&
      (!author || theme.author?.toLowerCase() === author) &&
      matches(theme, query.q) &&
      (!keep.mode || theme.mode === keep.mode) &&
      (!keep.hue.length || keep.hue.includes(theme.hue)) &&
      (!keep.tag.length || keep.tag.some((tag) => theme.tags.includes(tag))) &&
      (!keep.video || theme.video),
  )
}

const byName = new Intl.Collator('en', { sensitivity: 'base' }).compare

/**
 * Order themes. Popular is by GitHub stars, Newest by the day the registry
 * listed them. The themes Omarchy ships have neither, so both put them
 * after the listed ones, in Omarchy's own order.
 */
export function sortThemes(themes: ThemeCard[], sort: Sort) {
  const stockLast = (a: ThemeCard, b: ThemeCard) =>
    Number(Boolean(a.stock)) - Number(Boolean(b.stock))
  const list = [...themes]
  if (sort === 'popular')
    list.sort(
      (a, b) => stockLast(a, b) || b.stars - a.stars || byName(a.name, b.name),
    )
  else if (sort === 'new')
    list.sort(
      (a, b) =>
        stockLast(a, b) ||
        (b.added ?? '').localeCompare(a.added ?? '') ||
        byName(a.name, b.name),
    )
  else list.sort((a, b) => byName(a.name, b.name))
  return list
}

/** The themes a query shows, in order. */
export function selectThemes(directory: Directory, query: ThemeQuery) {
  return sortThemes(narrow(directory, query, query), query.sort)
}

/** How many themes each collection holds. */
export function collectionCounts(directory: Directory) {
  return Object.fromEntries(
    COLLECTIONS.map((collection) => [
      collection,
      narrow(directory, { ...DEFAULT_QUERY, collection }, DEFAULT_QUERY).length,
    ]),
  ) as Record<Collection, number>
}

const tally = <K extends string>(keys: K[]) => {
  const counts = {} as Partial<Record<K, number>>
  for (const key of keys) counts[key] = (counts[key] ?? 0) + 1
  return counts
}

/** How many themes each refinement would show, with the others as they
 *  are. A hue or tag is counted as if it were the only one picked. */
export function refineCounts(directory: Directory, query: ThemeQuery) {
  const { mode, hue, tag, video } = query
  return {
    mode: tally(
      narrow(directory, query, { mode: null, hue, tag, video }).map(
        (theme) => theme.mode,
      ),
    ),
    hue: tally(
      narrow(directory, query, { mode, hue: [], tag, video }).map(
        (theme) => theme.hue,
      ),
    ),
    tag: tally(
      narrow(directory, query, { mode, hue, tag: [], video }).flatMap(
        (theme) => theme.tags,
      ),
    ),
    video: narrow(directory, query, { mode, hue, tag, video: true }).length,
  }
}

/** The tags the most themes carry, most first, then by name. */
export function topTags(themes: ThemeCard[], limit: number) {
  const counts = tally(themes.flatMap((theme) => theme.tags))
  return Object.entries(counts)
    .sort(([a, x = 0], [b, y = 0]) => y - x || byName(a, b))
    .slice(0, limit)
    .map(([tag]) => tag)
}

/** A theme's preview, 480 or 1200 pixels wide: a listed theme's from the
 *  registry's CDN (immutable, named by the commit it validated); a stock
 *  theme's is the one it has, at one size. */
export function previewUrl(theme: ThemeCard, width: 480 | 1200) {
  return theme.stock
    ? (theme.preview ?? '')
    : `${THEMES_CDN}/v1/previews/${encodeURIComponent(theme.slug)}/${theme.commit}/${width}.webp`
}

/** A theme's page: /themes/<owner>/<name>/ (themePaths). */
export const themePath = (theme: Pick<ThemeCard, 'path' | 'slug'>) =>
  `/themes/${theme.path ?? theme.slug}/`

/** Who a theme is listed under: its author's GitHub login, lowercased, or
 *  omarchy for the themes Omarchy ships. */
export const themeOwner = (theme: Pick<ThemeCard, 'author' | 'stock'>) =>
  theme.stock || !theme.author ? 'omarchy' : theme.author.toLowerCase()

/** What an address under /themes/<owner>/ already says, so a theme's own
 *  name leaves it off: theme-cosmos and gerenuk-omarchy are cosmos and
 *  gerenuk there. */
const REDUNDANT = [/^theme-/, /-theme$/, /^omarchy-/, /-omarchy$/]

/**
 * Every theme's address under /themes/, `<owner>/<name>`, by slug: its
 * author's login and its own name, so /themes/tahayvr/sunset-drive/. The
 * name drops what the address says already: the username the registry
 * adds to a taken name (gruvbox-yourname), and theme or omarchy at either
 * end. A shortening that would give two of an author's themes the same
 * address is skipped, so every address stays its own.
 */
export function themePaths(
  themes: ReadonlyArray<Pick<ThemeCard, 'slug' | 'author' | 'stock'>>,
): Map<string, string> {
  const shorten = (slug: string, owner: string) => {
    let name = slug.toLowerCase()
    const suffix = `-${owner}`
    if (name.endsWith(suffix) && name.length > suffix.length)
      name = name.slice(0, -suffix.length)
    for (const extra of REDUNDANT) {
      const trimmed = name.replace(extra, '')
      if (trimmed) name = trimmed
    }
    return name
  }
  const wanted = themes.map((theme) => {
    const owner = themeOwner(theme)
    return { theme, owner, name: shorten(theme.slug, owner) }
  })
  const count = new Map<string, number>()
  for (const { owner, name } of wanted)
    count.set(`${owner}/${name}`, (count.get(`${owner}/${name}`) ?? 0) + 1)
  const taken = new Set(
    themes.map((theme) => `${themeOwner(theme)}/${theme.slug}`),
  )
  const paths = new Map<string, string>()
  for (const { theme, owner, name } of wanted) {
    const key = `${owner}/${name}`
    const clash = count.get(key)! > 1 || (name !== theme.slug && taken.has(key))
    paths.set(theme.slug, clash ? `${owner}/${theme.slug}` : key)
  }
  return paths
}

/**
 * The command that installs a theme. Omarchy installs a listed theme from
 * its repository's address today; `omarchy theme install <name>`, which
 * the registry's catalog already names, needs an Omarchy that reads the
 * catalog, and themes.omarchy.org shows the address until one ships. A
 * theme Omarchy ships is already installed, so its command applies it.
 */
export function installCommand(theme: ThemeCard, details: ThemeDetails) {
  return theme.stock
    ? `omarchy theme set ${theme.slug}`
    : `omarchy theme install ${details.repo}`
}

/** A theme's wallpapers and videos, as addresses. */
export function wallpaperUrls(details: ThemeDetails) {
  const set = details.wallpapers
  if (!set) return []
  const url = (file: string) => set.base + encodeURIComponent(file)
  return [
    ...set.images.map((file) => ({ file, url: url(file), video: false })),
    ...set.videos.map((file) => ({ file, url: url(file), video: true })),
  ]
}

export function oklab(color: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(color)
  if (!m) return null
  const n = parseInt(m[1], 16)
  const lin = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  const r = lin(((n >> 16) & 255) / 255)
  const g = lin(((n >> 8) & 255) / 255)
  const b = lin((n & 255) / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m2 = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m2 - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m2 + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m2 - 0.808675766 * s,
  ]
}

function distance(a?: string, b?: string) {
  const x = a ? oklab(a) : null
  const y = b ? oklab(b) : null
  return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : 1
}

/**
 * How unlike two themes are, lower being closer: their accents compared in
 * OKLab, then their backgrounds, a step apart when they fall in different
 * hue buckets, and a little closer for every tag they share (up to three).
 */
export function unlikeness(a: ThemeCard, b: ThemeCard) {
  const shared = a.tags.filter((tag) => b.tags.includes(tag)).length
  return (
    0.6 * distance(a.strip[0], b.strip[0]) +
    0.4 * distance(a.strip[1], b.strip[1]) +
    (a.hue === b.hue ? 0 : 0.08) -
    0.03 * Math.min(shared, 3)
  )
}

/** Whether dark text reads on a color: for a swatch's own label. */
export function isLight(color: string) {
  const lab = oklab(color)
  return lab ? lab[0] > 0.65 : false
}
