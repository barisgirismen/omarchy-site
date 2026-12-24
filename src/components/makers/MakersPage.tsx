import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DirectoryCount,
  DirectoryFilters,
  DirectorySort,
  DirectoryToolbar,
  SearchHits,
  SheetCollections,
  SheetLink,
  directoryColumnClass,
  searchPlaceholder,
} from '@/components/DirectoryToolbar'
import { ListingHeading } from '@/components/ListingHeading'
import { PixelLabel } from '@/components/PixelLabel'
import { SearchField } from '@/components/SearchField'
import { StarIcon } from '@/components/icons'
import { MakerAvatar } from '@/components/makers/MakerAvatar'
import {
  MakersNav,
  PUBLISH_LINKS,
  kindHref,
  kindLabel,
} from '@/components/makers/MakersNav'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  MAKER_KINDS,
  MAKER_ORDERS,
  WORK_SHOWN,
  madeIn,
  makerHref,
  starsIn,
  workUrl,
} from '@/lib/makers'
import type { MakerKind, MakerSort, MakerSummary } from '@/lib/makers'

/** Makers shown at first, and added by each "Show more". */
const PAGE = 50
/** The leaders, each with a card of their own over the list. */
const LEADERS = 3

const SORTS: Array<MakerSort> = ['stars', 'made', 'name']
const sortLabel = (sort: MakerSort) =>
  ({
    stars: t('Most starred'),
    made: t('Most made'),
    name: t('Name'),
  })[sort]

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

/** What a maker has made, of the kind on show. */
const madeLine = (maker: MakerSummary, kind: MakerKind) =>
  [
    maker.themes && kind !== 'plugins'
      ? counted(maker.themes, t('theme'), t('themes'))
      : null,
    maker.plugins && kind !== 'themes'
      ? counted(maker.plugins, t('plugin'), t('plugins'))
      : null,
  ]
    .filter(Boolean)
    .join(' · ')

/** A maker with their place in the order. Equal makers share a place, and
 *  one with no stars has none, as makers by name have none. */
type Ranked = { maker: MakerSummary; rank: number | null }

function rankMakers(
  makers: Array<MakerSummary>,
  sort: MakerSort,
  kind: MakerKind,
): Array<Ranked> {
  const sorted = makers
    .filter((maker) => madeIn(maker, kind) > 0)
    .sort((a, b) => MAKER_ORDERS[sort](a, b, kind))
  if (sort === 'name') return sorted.map((maker) => ({ maker, rank: null }))
  const value = sort === 'stars' ? starsIn : madeIn
  let rank = 0
  let last = -1
  return sorted.map((maker, i) => {
    const n = value(maker, kind)
    if (n !== last) rank = i + 1
    last = n
    return { maker, rank: n > 0 ? rank : null }
  })
}

const picturesOf = (maker: MakerSummary, kind: MakerKind) =>
  maker.work
    .filter((work) => kind === 'all' || (kind === 'themes') === 'theme' in work)
    .map(workUrl)

function Picture({ src }: { src?: string }) {
  return (
    <span className="block aspect-video overflow-hidden bg-bg-deep">
      {src ? (
        <img
          src={src}
          alt=""
          width={480}
          height={270}
          loading="lazy"
          decoding="async"
          className="img-outlined size-full object-cover"
        />
      ) : null}
    </span>
  )
}

function Stars({ stars }: { stars: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 font-mono text-xs leading-[22px] text-text-secondary tabular-nums">
      <StarIcon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{t('Stars')}</span>
      {number(stars)}
    </span>
  )
}

type MakerProps = Ranked & { kind: MakerKind }

/** One of the leaders: their best work, then their place in the site's
 *  pixel numerals beside who they are. */
function LeaderCard({ maker, rank, kind }: MakerProps) {
  const [best] = picturesOf(maker, kind)
  const stars = starsIn(maker, kind)
  return (
    <a
      href={makerHref(maker.login)}
      className="group flex h-full flex-col bg-surface ring-1 ring-text/15 hover:ring-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Picture src={best} />
      <span className="flex items-start gap-3 px-4 pt-4 max-sm:px-3 max-sm:pt-3">
        <MakerAvatar login={maker.login} size={44} className="max-sm:hidden" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-sans text-[17px] leading-[22px] font-[560] text-text decoration-border-strong underline-offset-3 group-hover:underline max-sm:text-[15px]">
            {maker.name ?? maker.login}
          </span>
          <span className="truncate font-mono text-xs leading-snug text-text-muted">
            {maker.location ?? `@${maker.login}`}
          </span>
        </span>
        <span className="sr-only">#{rank}</span>
        <PixelLabel
          text={String(rank)}
          cell={4}
          className="mt-px shrink-0 text-brand"
        />
      </span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-x-2 px-4 pt-3 pb-3.5 max-sm:px-3 max-sm:pb-2.5">
        <span className="font-mono text-xs leading-snug text-text-secondary">
          {madeLine(maker, kind)}
        </span>
        {stars ? <Stars stars={stars} /> : null}
      </span>
    </a>
  )
}

/** One maker in the list: their place, picture, name, where they are and
 *  what they've made, a look at it, and its stars, the whole row a link to
 *  their page. */
function MakerRow({ maker, rank, kind }: MakerProps) {
  const stars = starsIn(maker, kind)
  const pictures = picturesOf(maker, kind).slice(0, WORK_SHOWN)
  return (
    <a
      href={makerHref(maker.login)}
      className="group flex min-w-0 items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-4"
    >
      <span className="w-8 shrink-0 font-mono text-xs text-text-muted tabular-nums sm:w-9">
        {rank === null ? null : number(rank)}
      </span>
      <MakerAvatar login={maker.login} size={44} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-sans text-base leading-[22px] font-[550] text-text decoration-border-strong underline-offset-3 group-hover:underline">
          {maker.name ?? maker.login}
        </span>
        <span className="truncate font-mono text-xs leading-snug text-text-secondary">
          {madeLine(maker, kind)}
          {maker.location ? (
            <span className="text-text-muted"> · {maker.location}</span>
          ) : null}
        </span>
      </span>
      {/* Always three pictures wide, so everyone's line up. */}
      <span
        aria-hidden="true"
        className="hidden shrink-0 grid-cols-[repeat(3,80px)] gap-2 md:grid"
      >
        {pictures.map((src) => (
          <Picture key={src} src={src} />
        ))}
      </span>
      <span className="flex min-w-12 justify-end sm:min-w-16">
        {stars ? <Stars stars={stars} /> : null}
      </span>
    </a>
  )
}

const kindAt = (search: string): MakerKind => {
  const kind = new URLSearchParams(search).get('kind')
  return kind === 'themes' || kind === 'plugins' ? kind : 'all'
}

/**
 * /makers/: everyone who has made a theme or a plugin, ranked, the first
 * three with a card each, searchable by name, login or place. The build
 * renders the first of them; the rest load with the whole list.
 */
export function MakersPage({
  top,
  counts,
}: {
  top: Array<MakerSummary>
  counts: Record<MakerKind, number>
}) {
  const [all, setAll] = useState<Array<MakerSummary> | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<MakerSort>('stars')
  const [kind, setKind] = useState<MakerKind>('all')
  const [shown, setShown] = useState(PAGE)
  const [sheetOpen, setSheetOpen] = useState(false)
  const results = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The first render has to be the build's, so the address is read after.
    setKind(kindAt(location.search))
    let live = true
    loadMakers().then(
      (list) => live && setAll(list),
      () => {},
    )
    return () => {
      live = false
    }
  }, [])

  const pickSort = (next: MakerSort) => {
    setSort(next)
    setShown(PAGE)
  }
  const pickKind = (next: MakerKind) => {
    setKind(next)
    setShown(PAGE)
    history.replaceState(history.state, '', kindHref(next))
    const y = results.current?.getBoundingClientRect().top ?? 0
    if (y < 0) window.scrollTo(0, window.scrollY + y - 96)
  }

  // Until the whole list loads, the build's first makers are all there is.
  const ranked = useMemo(
    () => rankMakers(all ?? top, sort, kind),
    [all, top, sort, kind],
  )
  const needle = q.trim().toLowerCase()
  const found = needle
    ? ranked.filter(({ maker }) =>
        [maker.login, maker.name, maker.location].some((text) =>
          text?.toLowerCase().includes(needle),
        ),
      )
    : ranked
  const count = needle ? found.length : counts[kind]
  const leaders = needle || sort === 'name' ? [] : found.slice(0, LEADERS)
  const rows = found.slice(leaders.length, shown)
  const visible = leaders.length + rows.length
  const left = count - visible
  const tally = counted(count, t('maker'), t('makers'))

  return (
    <>
      <MakersNav active={kind} counts={counts} onPick={pickKind} />
      <div className={directoryColumnClass}>
        <ListingHeading title={t('Makers')} to="/makers/">
          <p>{t('Everyone who has made a theme or a plugin for Omarchy.')}</p>
        </ListingHeading>
        <DirectoryToolbar
          toolbarRef={results}
          search={
            <SearchField
              value={q}
              onChange={(value) => {
                setQ(value)
                setShown(PAGE)
              }}
              placeholder={searchPlaceholder(count, tally, t('Search makers'))}
              label={t('Search makers by name, GitHub login or location')}
              trailing={
                q ? (
                  <SearchHits
                    total={count}
                    text={tally}
                    onClear={() => setQ('')}
                  />
                ) : null
              }
            />
          }
          sort={
            <DirectorySort
              value={sort}
              options={SORTS.map((value) => ({
                value,
                label: sortLabel(value),
              }))}
              onChange={pickSort}
            />
          }
          view={null}
          count={<DirectoryCount text={tally} />}
          filters={
            <DirectoryFilters
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              refined={kind === 'all' ? 0 : 1}
              show={`${t('Show')} ${tally}`}
            >
              <SheetCollections
                label={t('Makers')}
                items={MAKER_KINDS.map((value) => ({
                  key: value,
                  label: kindLabel(value),
                  count: counts[value],
                  on: value === kind,
                  pick: () => pickKind(value),
                }))}
              />
              {PUBLISH_LINKS.map(([href, label]) => (
                <SheetLink key={href} href={href}>
                  {label}
                </SheetLink>
              ))}
            </DirectoryFilters>
          }
        />
        {leaders.length ? (
          <ol className="grid grid-cols-2 gap-3 pt-5 pb-3 sm:grid-cols-3 sm:gap-5">
            {leaders.map((entry) => (
              <li
                key={entry.maker.login}
                className="min-w-0 max-sm:first:col-span-2"
              >
                <LeaderCard {...entry} kind={kind} />
              </li>
            ))}
          </ol>
        ) : null}
        {rows.length ? (
          <ol start={leaders.length + 1}>
            {rows.map((entry) => (
              <li
                key={entry.maker.login}
                className="min-w-0 border-b border-text/15"
              >
                <MakerRow {...entry} kind={kind} />
              </li>
            ))}
          </ol>
        ) : leaders.length ? null : (
          <p className="py-16 text-center text-[15px] text-text">
            {t('No makers match “{q}”').replace('{q}', q.trim())}
          </p>
        )}
        {left > 0 ? (
          <div className="mt-6 flex flex-col items-center gap-3 pt-4">
            <button
              type="button"
              disabled={!all}
              onClick={() => setShown((n) => n + PAGE)}
              className="flex h-10 items-center border border-border-strong px-5 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96] disabled:opacity-50"
            >
              {t('Show more')}
            </button>
            <p className="font-mono text-[12px] text-text-muted tabular-nums">
              {number(visible)} {t('of')} {number(count)}
            </p>
          </div>
        ) : null}
      </div>
    </>
  )
}
