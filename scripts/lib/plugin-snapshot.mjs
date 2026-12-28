import { assetId } from './asset-id.mjs'

/**
 * The marketplace's catalogue (omacom/omarchy-plugin-marketplace,
 * site/catalog.json, about 16 MB) cut down to what the site's plugin pages
 * show, for src/data/plugins.json. The marketplace stays where plugins are
 * submitted, checked and published; the site only reads this snapshot.
 *
 * Each plugin keeps the fields its page needs and drops the rest (the
 * security baseline's fingerprints, review history, source dimensions).
 * Empty and false fields are left out, and the marketplace's decisions are
 * taken here once (the status it would show, the command it would offer,
 * whether the listed commit is the verified one), so the pages don't
 * repeat its rules.
 */

/** Where the marketplace serves its images; catalogue paths are relative. */
export const MARKETPLACE_ASSETS = 'https://plugins.omarchy.org/'

const noEmDash = (s) => String(s ?? '').replace(/\s*—\s*/g, ' - ')
/** An author as their plugin credits them, less any email address: the site
 *  names makers, it doesn't pass their addresses on. */
const creditOf = (author) =>
  noEmDash(author)
    .replace(/\s*<[^<>]*@[^<>]*>/g, '')
    .replace(/\s*[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '')
    .trim()
const sha = (value) => (/^[a-f0-9]{40}$/i.test(value ?? '') ? value : null)
const day = (value) => (value ? String(value).slice(0, 10) : null)
/** A marketplace image path, relative to MARKETPLACE_ASSETS. */
const image = (value) =>
  typeof value === 'string' && /^assets\/img\/[\w./-]+$/.test(value)
    ? value
    : null
/** Only links a page may open: https, on GitHub. */
const github = (value) =>
  typeof value === 'string' &&
  /^https:\/\/github\.com\/[\w./%#?=&-]+$/.test(value)
    ? value
    : null

/**
 * A plugin's card and page images. The marketplace names them after one
 * stem, `<stem>-card.webp` and `<stem>-detail.webp`, so the stem alone is
 * kept; images named any other way keep their paths.
 */
function previews(p) {
  const thumb = image(p.previewThumbnail)
  const full = image(p.previewImage)
  const stem = /^assets\/img\/plugins\/(.+)-card\.webp$/.exec(thumb ?? '')?.[1]
  return stem && full === `assets/img/plugins/${stem}-detail.webp`
    ? { preview: stem }
    : { thumb, image: full }
}

/** Drops empty fields, so the snapshot only says what is there. */
function compact(record) {
  return Object.fromEntries(
    Object.entries(record).filter(
      ([, v]) =>
        v !== null &&
        v !== undefined &&
        v !== false &&
        v !== '' &&
        !(Array.isArray(v) && v.length === 0),
    ),
  )
}

/** One catalogue entry as the site keeps it. */
export function snapshotPlugin(p) {
  const builtIn = Boolean(p.builtIn || p.sourceType === 'builtin')
  const failed = p.upstreamCheckStatus === 'failed'
  const installable = !builtIn && Boolean(p.installAvailable) && !failed
  const suite = p.repositoryLayout === 'suite'
  const listingCommit = sha(p.listingValidatedCommit)
  const snapshotVerified =
    !builtIn &&
    !suite &&
    p.verificationSnapshotStatus === 'verified' &&
    Boolean(sha(p.verificationCommit)) &&
    sha(p.verificationCommit) === listingCommit
  // The marketplace hides the stock note under a one-command install of a
  // repository-root plugin; everywhere else the note is the instructions.
  const note =
    installable && p.repositoryLayout === 'root-plugin'
      ? ''
      : noEmDash(p.installNote ?? '')
  return compact({
    id: assetId(p.id),
    name: noEmDash(p.name),
    description: noEmDash(p.description ?? ''),
    author: creditOf(p.author),
    category: p.category ?? 'Other',
    kind: p.kind ?? null,
    tags: Array.isArray(p.tags)
      ? p.tags.filter((t) => typeof t === 'string')
      : [],
    stars: Number(p.stars ?? 0) || null,
    version: p.version ?? null,
    license: p.license && p.license !== 'See repository' ? p.license : null,
    builtIn,
    suite,
    verified: !builtIn && !suite && p.verificationStatus === 'verified',
    snapshotVerified,
    updateUnverified:
      snapshotVerified && p.verificationCoverage === 'update-unverified',
    status: failed
      ? 'Compatibility failed'
      : (p.status ?? (installable ? 'Available' : 'Installation unavailable')),
    command: builtIn
      ? (p.officialCommand ?? null)
      : installable
        ? p.installCommand
        : null,
    commandLabel: builtIn ? (p.officialCommandLabel ?? null) : null,
    note,
    repo: github(p.repo),
    source: github(p.sourceUrl),
    listingCommit,
    listingAt: day(p.listingValidatedAt),
    // Only when upstream has moved on from the listed commit. The time of
    // the marketplace's last check is left out: it changes on every run,
    // and would rewrite every line of the snapshot with it.
    upstreamCommit:
      sha(p.upstreamObservedCommit) !== listingCommit
        ? sha(p.upstreamObservedCommit)
        : null,
    addedAt: day(p.addedAt ?? p.listedAt),
    updatedAt: day(p.repositoryUpdatedAt),
    ...previews(p),
    imageW: Number(p.previewWidth) || null,
    imageH: Number(p.previewHeight) || null,
    accent: p.accent ?? null,
    initials: p.initials ?? null,
  })
}

/** The catalogue as the site keeps it, in id order, so a plugin keeps its
 *  line from one refresh to the next. */
export function snapshotPlugins(catalog) {
  const ids = new Set()
  return (catalog?.plugins ?? [])
    .filter((p) => p?.id && p?.name)
    .map((p) => {
      const plugin = snapshotPlugin(p)
      const { id, command, builtIn, repo } = plugin
      // A catalog entry can put a command on the visitor's clipboard.
      const expected = builtIn
        ? `omarchy plugin enable ${id}`
        : `omarchy plugin add ${repo}.git --enable`
      if (
        ids.has(id) ||
        typeof p.name !== 'string' ||
        !p.name.trim() ||
        typeof plugin.category !== 'string' ||
        (!builtIn &&
          !/^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(repo ?? '')) ||
        (command && command !== expected) ||
        [p.version, p.license, p.kind, p.status, p.initials, p.accent].some(
          (value) => value != null && typeof value !== 'string',
        )
      )
        throw new Error(`Invalid plugin: ${id}`)
      ids.add(id)
      return plugin
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** One plugin to a line, so a refresh's diff shows which plugins changed. */
export function serializeSnapshot(generatedAt, plugins) {
  return `{"generatedAt":${JSON.stringify(generatedAt ?? null)},"plugins":[\n${plugins
    .map((p) => JSON.stringify(p))
    .join(',\n')}\n]}\n`
}

/** A count from the marketplace's engagement API, or 0. */
const count = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0)

/**
 * src/data/plugin-stats.json: the engagement API's counts (GET /v1/stats)
 * for the listed plugins, as [views, copies, hearts] by id, one to a line.
 * Ids the API counts but the catalogue no longer lists are left out.
 */
export function serializeStats(plugins, counted) {
  const lines = plugins.flatMap((p) => {
    const c = counted[p.id]
    if (!c) return []
    const row = [count(c.views), count(c.copies), count(c.hearts)]
    return row.some(Boolean)
      ? [`${JSON.stringify(p.id)}:${JSON.stringify(row)}`]
      : []
  })
  return `{\n${lines.join(',\n')}\n}\n`
}
