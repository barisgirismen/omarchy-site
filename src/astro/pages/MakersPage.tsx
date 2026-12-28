import { useEffect, useMemo, useRef, useState } from 'react'
import { DirectoryNav } from '@/components/DirectoryNav'
import type { DirectoryItem } from '@/components/DirectoryNav'
import {
  DirectoryFilters,
  DirectoryToolbar,
  ShowMore,
  directoryColumnClass,
} from '@/components/DirectoryToolbar'
import { ListingHeading } from '@/components/ListingHeading'
import { MakerAvatar } from '@/components/MakerAvatar'
import { PixelLabel } from '@/components/PixelLabel'
import { StarIcon } from '@/components/icons'
import { loadMakers } from '@/astro/directory-client'
import { number } from '@/i18n/format'
import { searchable, t } from '@/i18n/site'
import {
  MAKER_KINDS,
  WORK_SHOWN,
  makerHref,
  rankMakers,
  starsIn,
  workUrl,
} from '@/lib/makers'
import type {
  MakerKind,
  MakerSort,
  MakerSummary,
  RankedMaker,
} from '@/lib/makers'
import { useImageFailed } from '@/lib/use-image-failed'

/** Makers shown at first, and added by each "Show more". */
const PAGE = 50
/** The leaders, each with a card of their own over the list. */
const LEADERS = 3

const SORTS: Array<{ value: MakerSort; label: string }> = [
  { value: 'stars', label: t('Most starred') },
  { value: 'made', label: t('Most made') },
  { value: 'name', label: t('Name') },
]

const kindLabel = (kind: MakerKind) =>
  ({
    all: t('All makers'),
    themes: t('Theme makers'),
    plugins: t('Plugin makers'),
  })[kind]
const kindHref = (kind: MakerKind) =>
  kind === 'all' ? '/makers/' : `/makers/?kind=${kind}`

/** "3 themes", "1 plugin": a count and what it counts. */
function counted(n: number, one: string, many: string) {
  return `${number(n)} ${n === 1 ? one : many}`
}

const madeLine = (maker: MakerSummary, kind: MakerKind) =>
  [
    maker.plugins && kind !== 'themes'
      ? counted(maker.plugins, t('plugin'), t('plugins'))
      : null,
    maker.themes && kind !== 'plugins'
      ? counted(maker.themes, t('theme'), t('themes'))
      : null,
  ]
    .filter(Boolean)
    .join(' · ')

const picturesOf = (maker: MakerSummary, kind: MakerKind) =>
  maker.work
    .filter((work) => kind === 'all' || (kind === 'themes') === 'theme' in work)
    .map(workUrl)

function Picture({ src }: { src?: string }) {
  const [failed, picture] = useImageFailed(src)
  return (
    <span className="block aspect-video overflow-hidden bg-bg-deep">
      {src && !failed ? (
        <img
          {...picture}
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

type MakerProps = RankedMaker & { kind: MakerKind }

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
            <bdi>@{maker.login}</bdi>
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
          <span className="text-text-muted">
            <bdi>@{maker.login}</bdi> ·{' '}
          </span>
          {madeLine(maker, kind)}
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

/** Everyone who has made a theme or a plugin, ranked. The build renders the
 *  first of them, and the rest load with the whole list. */
export function MakersPage({
  top,
  counts,
}: {
  top: Array<MakerSummary>
  counts: Record<MakerKind, number>
}) {
  const [all, setAll] = useState<Array<MakerSummary> | null>(null)
  const [failed, setFailed] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<MakerSort>('stars')
  const [kind, setKind] = useState<MakerKind>('all')
  const [shown, setShown] = useState(PAGE)
  const results = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const restore = useRef(0)

  useEffect(() => {
    // The first render has to be the build's, so the address is read after.
    setKind(kindAt(location.search))
    const kept = history.state?.makers
    if (kept) {
      setQ(kept.q)
      setSort(kept.sort)
      setShown(kept.shown)
      restore.current = kept.y
    }
    let live = true
    loadMakers().then(
      (list) => live && setAll(list),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [])

  // Astro may land on the short first page before the full list is drawn.
  useEffect(() => {
    if (!all || !restore.current) return
    const top = restore.current
    restore.current = 0
    requestAnimationFrame(() => window.scrollTo({ top, behavior: 'instant' }))
  }, [all])

  useEffect(() => {
    const index = history.state?.index
    const save = () => {
      if (history.state?.index !== index) return
      const makers = { q, sort, shown, y: restore.current || window.scrollY }
      history.replaceState({ ...history.state, makers }, '')
    }
    document.addEventListener('astro:before-preparation', save)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('astro:before-preparation', save)
      window.removeEventListener('pagehide', save)
    }
  }, [q, sort, shown])

  const pickKind = (next: MakerKind) => {
    restore.current = 0
    setKind(next)
    setShown(PAGE)
    history.replaceState(history.state, '', kindHref(next))
    const y = results.current?.getBoundingClientRect().top ?? 0
    if (y < 0)
      window.scrollTo({ top: window.scrollY + y - 96, behavior: 'instant' })
  }

  const terms = searchable(q).split(/\s+/).filter(Boolean)
  // Until the whole list loads, the build's first makers are all there is.
  const ranked = useMemo(
    () => rankMakers(all ?? top, sort, kind),
    [all, top, sort, kind],
  )
  const needle = q.trim().toLowerCase()
  const searching = Boolean(needle) && !all
  const found = needle
    ? ranked.filter(({ maker }) =>
        terms.every((term) =>
          searchable(
            [maker.login, maker.name, maker.location].join(' '),
          ).includes(term),
        ),
      )
    : ranked
  const count = needle ? found.length : counts[kind]
  const leaders = needle || sort === 'name' ? [] : found.slice(0, LEADERS)
  const rows = found.slice(leaders.length, shown)
  const visible = leaders.length + rows.length
  const loading = t('Loading makers…')
  const tally = counted(count, t('maker'), t('makers'))
  const items: DirectoryItem[] = [
    ...MAKER_KINDS.map((key) => ({
      key,
      label: kindLabel(key),
      href: kindHref(key),
      count: counts[key],
    })),
    {
      key: 'publish-plugin',
      label: t('Publish a plugin'),
      href: '/plugins/publish/',
      divided: true,
    },
    {
      key: 'publish-theme',
      label: t('Publish a theme'),
      href: '/themes/publish/',
    },
  ]
  const nav = {
    items,
    active: kind,
    onPick: (key: string) => pickKind(key as MakerKind),
  }

  return (
    <>
      <DirectoryNav label={t('Makers')} {...nav} />
      <div data-manual-content className={directoryColumnClass}>
        <ListingHeading title={t('Makers')} to="/makers/">
          {t('Everyone who has made a theme or a plugin for Omarchy.')}
        </ListingHeading>
        <DirectoryToolbar
          toolbarRef={results}
          query={q}
          onSearch={(value) => {
            restore.current = 0
            setQ(value)
            setShown(PAGE)
          }}
          label={t('Search makers by name, GitHub login or location')}
          placeholder={t('Search makers')}
          total={searching ? null : count}
          text={tally}
          status={searching ? (failed ? '' : loading) : tally}
          sort={sort}
          sorts={SORTS}
          onSort={(next) => {
            restore.current = 0
            setSort(next)
            setShown(PAGE)
          }}
        >
          <DirectoryFilters
            refined={kind === 'all' ? 0 : 1}
            show={searching ? t('Done') : `${t('Show')} ${tally}`}
            {...nav}
          />
        </DirectoryToolbar>
        {failed ? (
          <p role="alert" className="mt-6 text-[13px] text-text-secondary">
            {t('Check your connection, then reload the page.')}
          </p>
        ) : null}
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
          <ol ref={list} start={leaders.length + 1}>
            {rows.map((entry) => (
              <li
                key={entry.maker.login}
                className="min-w-0 border-b border-text/15"
              >
                <MakerRow {...entry} kind={kind} />
              </li>
            ))}
          </ol>
        ) : leaders.length || failed ? null : (
          <p className="py-16 text-center text-[15px] text-text">
            {all
              ? t('No makers match “{q}”').replace('{q}', q.trim())
              : loading}
          </p>
        )}
        <ShowMore
          shown={visible}
          total={count}
          onClick={() => {
            setShown(shown + PAGE)
            requestAnimationFrame(() =>
              list.current?.querySelectorAll('a')[rows.length]?.focus(),
            )
          }}
          disabled={!all}
          className="mt-6 border-0 pt-4"
        />
      </div>
    </>
  )
}
