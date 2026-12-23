import { useEffect, useState } from 'react'
import {
  DirectoryCount,
  DirectorySort,
  DirectoryToolbar,
  directoryColumnClass,
  SearchClear,
} from '@/components/DirectoryToolbar'
import { ListingHeading } from '@/components/ListingHeading'
import { SearchField } from '@/components/SearchField'
import { StarIcon } from '@/components/icons'
import { MakerAvatar } from '@/components/makers/MakerAvatar'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { makerHref } from '@/lib/makers'
import type { MakerSummary } from '@/lib/makers'

/** Makers shown at first, and added by each "Show more". */
const PAGE = 48

type MakerSort = 'made' | 'themes' | 'plugins' | 'stars' | 'name'
const MAKER_SORTS: Array<MakerSort> = [
  'made',
  'themes',
  'plugins',
  'stars',
  'name',
]
const sortLabel = (sort: MakerSort) =>
  ({
    made: t('Most made'),
    themes: t('Most themes'),
    plugins: t('Most plugins'),
    stars: t('Most starred'),
    name: t('Name'),
  })[sort]

/** The orders, each falling back on what they've made in all, then the
 *  login, so equal makers keep a steady order. */
const madeInAll = (maker: MakerSummary) => maker.themes + maker.plugins
const byMade = (a: MakerSummary, b: MakerSummary) =>
  madeInAll(b) - madeInAll(a) ||
  b.stars + b.hearts - (a.stars + a.hearts) ||
  a.login.localeCompare(b.login)
const ORDERS: Record<MakerSort, (a: MakerSummary, b: MakerSummary) => number> =
  {
    made: byMade,
    themes: (a, b) => b.themes - a.themes || byMade(a, b),
    plugins: (a, b) => b.plugins - a.plugins || byMade(a, b),
    stars: (a, b) => b.stars - a.stars || b.hearts - a.hearts || byMade(a, b),
    name: (a, b) =>
      (a.name ?? a.login).localeCompare(b.name ?? b.login, undefined, {
        sensitivity: 'base',
      }),
  }

let everyone: Promise<Array<MakerSummary>> | null = null

/** Every maker, loaded once a visit; a failed load is forgotten. */
function loadMakers() {
  everyone ??= fetch('/data/makers.json')
    .then((res) => {
      if (!res.ok) throw new Error(`/data/makers.json: ${res.status}`)
      return res.json() as Promise<Array<MakerSummary>>
    })
    .catch((error: unknown) => {
      everyone = null
      throw error
    })
  return everyone
}

/** "3 themes", "1 plugin": a count and what it counts. */
function counted(n: number, one: string, many: string) {
  return `${number(n)} ${n === 1 ? one : many}`
}

/** One maker in the list: their picture, name, login, what they've made and
 *  its stars in all, the whole row a link to their page. */
function MakerRow({ maker }: { maker: MakerSummary }) {
  const made = [
    maker.themes ? counted(maker.themes, t('theme'), t('themes')) : null,
    maker.plugins ? counted(maker.plugins, t('plugin'), t('plugins')) : null,
  ].filter(Boolean)
  return (
    <a
      href={makerHref(maker.login)}
      className="group flex min-w-0 items-center gap-3.5 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <MakerAvatar login={maker.login} size={44} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate font-sans text-base leading-[22px] font-[550] text-text decoration-border-strong underline-offset-3 group-hover:underline">
          {maker.name ?? maker.login}
        </span>
        <span className="truncate font-mono text-xs leading-snug text-text-secondary">
          {maker.name ? `@${maker.login} · ` : ''}
          {made.join(' · ')}
        </span>
      </span>
      {maker.stars ? (
        <span className="ms-auto flex shrink-0 items-center gap-1 self-start font-mono text-xs leading-[22px] text-text-secondary tabular-nums">
          <StarIcon className="size-3.5" aria-hidden="true" />
          <span className="sr-only">{t('Stars')}</span>
          {number(maker.stars)}
        </span>
      ) : null}
    </a>
  )
}

/**
 * /makers/: everyone who has made a theme or a plugin, the most starred
 * and hearted first, searchable by name or login. The build renders the
 * first of them; the rest load with the whole list.
 */
function MakersIndex({
  top,
  total,
}: {
  top: Array<MakerSummary>
  total: number
}) {
  const [all, setAll] = useState<Array<MakerSummary> | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<MakerSort>('made')
  const [shown, setShown] = useState(PAGE)

  // The order isn't kept in the address, as the directories' view isn't.
  const pickSort = (next: MakerSort) => {
    setSort(next)
    setShown(PAGE)
  }

  useEffect(() => {
    let live = true
    loadMakers().then(
      (list) => live && setAll(list),
      () => {},
    )
    return () => {
      live = false
    }
  }, [])

  const needle = q.trim().toLowerCase()
  // Until the whole list loads, the build's first page, in the default
  // order, is all there is to show.
  const list = all ? [...all].sort(ORDERS[sort]) : top
  const results = needle
    ? list.filter(
        (maker) =>
          maker.login.toLowerCase().includes(needle) ||
          (maker.name?.toLowerCase().includes(needle) ?? false),
      )
    : list
  const count = needle ? results.length : total
  const visible = results.slice(0, shown)
  const left = count - visible.length

  return (
    <>
      <div className={directoryColumnClass}>
        <ListingHeading title={t('Makers')} to="/makers/">
          <p>{t('Everyone who has made a theme or a plugin for Omarchy.')}</p>
        </ListingHeading>
        <div>
          <DirectoryToolbar
            search={
              <SearchField
                value={q}
                onChange={(value) => {
                  setQ(value)
                  setShown(PAGE)
                }}
                placeholder={t('Search makers')}
                label={t('Search makers by name or GitHub login')}
                trailing={q ? <SearchClear onClear={() => setQ('')} /> : null}
              />
            }
            sort={
              <DirectorySort
                value={sort}
                options={MAKER_SORTS.map((value) => ({
                  value,
                  label: sortLabel(value),
                }))}
                onChange={pickSort}
              />
            }
            view={null}
            count={
              <DirectoryCount text={counted(count, t('maker'), t('makers'))} />
            }
          />
        </div>
        {visible.length ? (
          <ul className="grid gap-x-7 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((maker) => (
              <li key={maker.login} className="min-w-0 border-b border-text/15">
                <MakerRow maker={maker} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-16 text-center text-[15px] text-text">
            {t('No makers match “{q}”').replace('{q}', q.trim())}
          </p>
        )}
        {left > 0 ? (
          <div className="mt-6 flex flex-col items-center gap-3 border-t border-border-subtle pt-8">
            <button
              type="button"
              disabled={!all}
              onClick={() => setShown((n) => n + PAGE)}
              className="flex h-10 items-center border border-border-strong px-5 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96] disabled:opacity-50"
            >
              {t('Show more')}
            </button>
            <p className="font-mono text-[12px] text-text-muted tabular-nums">
              {number(visible.length)} {t('of')} {number(count)}
            </p>
          </div>
        ) : null}
      </div>
    </>
  )
}

/** The makers page: everyone who has made a theme or a plugin. A maker's
 *  own page is the maker frame's (src/pages/makers/view.astro). */
export function MakersPage({
  top,
  total,
}: {
  top: Array<MakerSummary>
  total: number
}) {
  return <MakersIndex top={top} total={total} />
}
