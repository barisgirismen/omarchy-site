/** The theme directory's data (src/data/themes.json, theme-details.json), from
 *  the registry's catalog and from the palettes Omarchy ships. */

export const CDN = 'https://cdn.themes.omarchy.org'

const TERMINAL = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta']
/** The colors on a card, which every theme has. */
const STRIP_KEYS = ['accent', 'background', 'foreground', ...TERMINAL]
/** And on a theme's page. */
const PALETTE_KEYS = [...STRIP_KEYS, ...TERMINAL.map((key) => `bright_${key}`)]

const IMAGE = /\.(?:jpe?g|png|webp|gif)$/i
const VIDEO = /\.(?:mp4|webm|mov|mkv)$/i

const noEmDash = (s) => String(s ?? '').replace(/\s*—\s*/g, ' - ')

/** `#rgb`, `#rrggbb` or `#rrggbbaa`, as lowercase `#rrggbb`; else null. */
function hex(value) {
  if (typeof value !== 'string') return null
  let v = value
    .trim()
    .toLowerCase()
    .replace(/^0x|^#/, '')
  if (/^[0-9a-f]{3}$/.test(v)) v = v.replace(/./g, (c) => c + c)
  if (/^[0-9a-f]{8}$/.test(v)) v = v.slice(0, 6)
  return /^[0-9a-f]{6}$/.test(v) ? `#${v}` : null
}

/** The palette keys a theme has, in display order, as `#rrggbb`. */
function palette(colors) {
  const out = {}
  for (const key of PALETTE_KEYS) {
    const value = hex(colors?.[key])
    if (value) out[key] = value
  }
  return out
}

function rgb(color) {
  const n = parseInt(color.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Light or dark from the background, as Omarchy's own fallback reads it. */
export function modeOf(background) {
  const [r, g, b] = rgb(background)
  return r + g + b > 382 ? 'light' : 'dark'
}

/** The registry's hue bucket for an accent color (its validator's
 *  hueBucket), so the themes Omarchy ships filter like the listed ones. */
export function hueOf(accent) {
  const [r, g, b] = rgb(accent).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  if (s < 0.15 || l < 0.08 || l > 0.95) return 'gray'
  if (h < 12 || h >= 352) return 'red'
  if (h < 38) return 'orange'
  if (h < 68) return 'yellow'
  if (h < 160) return 'green'
  if (h < 195) return 'teal'
  if (h < 255) return 'blue'
  if (h < 300) return 'purple'
  return 'pink'
}

/** The flat `key = "value"` lines of a colors.toml, which is all Omarchy's
 *  own palettes use. */
export function parseColorsToml(text) {
  const out = {}
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][\w-]*)\s*=\s*["']([^"']*)["']/.exec(line)
    if (m) out[m[1]] = m[2]
  }
  return out
}

const strip = (colors) =>
  STRIP_KEYS.map((key) => colors[key]).filter((value) => value)

/** The files directly in backgrounds/, where Omarchy picks from, at the commit
 *  the registry validated. Intros and loops are in folders of their own. */
function wallpapers(theme) {
  const files = (theme.installed_files ?? [])
    .filter((file) => /^backgrounds\/[^/]+$/.test(file))
    .map((file) => file.slice('backgrounds/'.length))
  const repo = new URL(theme.repo)
  const [owner, name] = repo.pathname.split('/').filter(Boolean)
  return {
    base: `https://raw.githubusercontent.com/${owner}/${name}/${theme.commit}/backgrounds/`,
    images: files.filter((file) => IMAGE.test(file)).sort(byNumber),
    videos: files.filter((file) => VIDEO.test(file)).sort(byNumber),
    bytes: Number(theme.backgrounds?.total_bytes ?? 0) || 0,
  }
}

/** File names in the order a person would number them: 2 before 10. */
const byNumber = new Intl.Collator('en', { numeric: true }).compare

export function listedTheme(theme) {
  // The repository goes in a command people copy into a terminal.
  if (
    typeof theme.name !== 'string' ||
    !theme.name.trim() ||
    typeof theme.repo !== 'string' ||
    !/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/?$/.test(theme.repo) ||
    typeof theme.commit !== 'string' ||
    !/^[a-f\d]{6,40}$/i.test(theme.commit) ||
    typeof theme.author?.login !== 'string' ||
    !/^[\w-]+$/.test(theme.author.login) ||
    (theme.tags != null &&
      (!Array.isArray(theme.tags) ||
        theme.tags.some((tag) => typeof tag !== 'string'))) ||
    (theme.license != null && typeof theme.license !== 'string')
  )
    throw new Error(`Invalid theme: ${theme.slug}`)
  const colors = palette(theme.colors)
  return {
    card: {
      slug: theme.slug,
      name: noEmDash(theme.name),
      author: theme.author?.login ?? null,
      mode: theme.mode === 'light' ? 'light' : 'dark',
      hue: theme.hue ?? hueOf(colors.accent ?? '#888888'),
      tags: theme.tags ?? [],
      stars: Number(theme.stars ?? 0),
      added: theme.added_at ?? null,
      ...(theme.featured ? { featured: true } : {}),
      ...(theme.backgrounds?.has_video ? { video: true } : {}),
      description: noEmDash(theme.description ?? ''),
      commit: theme.commit,
      ground: hex(theme.preview?.placeholder) ?? colors.background ?? null,
      strip: strip(colors),
    },
    details: {
      repo: theme.repo,
      license: theme.license ?? null,
      colors,
      wallpapers: wallpapers(theme),
      updated: theme.pushed_at ?? null,
    },
  }
}

/** A theme Omarchy ships, from its colors.toml. Its preview is the theme
 *  picker's, or without one the release's. */
export function stockTheme({ id, name, toml, version, preview }) {
  const raw = parseColorsToml(toml)
  const colors = palette(raw)
  if (!colors.background || !colors.accent)
    throw new Error(`Invalid colors.toml for ${id}`)
  const declared = raw.mode === 'light' || raw.mode === 'dark' ? raw.mode : null
  return {
    card: {
      slug: id,
      name,
      author: 'omacom',
      mode: declared ?? modeOf(colors.background ?? '#000000'),
      hue: hueOf(colors.accent ?? '#888888'),
      tags: [],
      stars: 0,
      added: null,
      stock: true,
      description: '',
      preview:
        preview ??
        `https://raw.githubusercontent.com/omacom/omarchy/v${version}/themes/${id}/preview.png`,
      ground: colors.background ?? null,
      strip: strip(colors),
    },
    details: {
      repo: `https://github.com/omacom/omarchy/tree/v${version}/themes/${id}`,
      license: 'MIT',
      colors,
      wallpapers: null,
      updated: null,
    },
  }
}

/** A stock theme's name, from its directory: tokyo-night is Tokyo Night. */
export function stockName(id, known = []) {
  const listed = known.find((theme) => theme.id === id)
  if (listed) return listed.name
  return id
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
