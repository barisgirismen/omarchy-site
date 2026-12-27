import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ListingHeading } from '@/components/ListingHeading'
import { SearchField } from '@/components/SearchField'
import {
  DirectoryCount,
  DirectoryEmpty,
  DirectoryFilters,
  DirectorySort,
  DirectoryToolbar,
  RefineGroup,
  RefineOption,
  RefineReset,
  SearchHits,
  SheetCollections,
  SheetLink,
  directoryColumnClass,
  directoryGridClass,
  dividedClass,
  refineClass,
  searchPlaceholder,
} from '@/components/DirectoryToolbar'
import { ConsoleIcon, VerifiedIcon } from '@/components/icons'
import { PluginTile } from '@/components/plugins/PluginRow'
import {
  LOCATION_EVENT,
  PluginsNav,
  listingKey,
  navItems,
} from '@/components/plugins/PluginsNav'
import { loadPluginList } from '@/components/plugins/plugin-data'
import { Skeleton } from '@/components/ui/skeleton'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  EMPTY_QUERY,
  PAGE_SIZE,
  SORTS,
  isEmptyQuery,
  queryPlugins,
  readQuery,
  writeQuery,
} from '@/lib/plugin-catalogue'
import type {
  Facets,
  DirectoryEntry,
  PluginQuery,
  PluginSort,
} from '@/lib/plugin-catalogue'
import type { PluginNav } from '@/astro/plugins-data'
import { cn } from '@/lib/utils'

const SORT_LABELS: Record<PluginSort, string> = {
  popular: t('Popular'),
  newest: t('Newest'),
  updated: t('Recently updated'),
  name: t('Name'),
}
const SORT_OPTIONS = SORTS.map((value) => ({
  value,
  label: SORT_LABELS[value],
}))

/** The scroll position and how many plugins were shown, kept with the
 *  page's history entry so Back from a plugin finds the list as it was. */
type Kept = {
  index: number
  scrollY: number
  pluginsShown?: number
  pluginsY?: number
}

const keep = (patch: Partial<Kept>) =>
  history.replaceState({ ...(history.state as object), ...patch }, '')

/** A jump, not the smooth scroll the page keeps for the hero's buttons. */
function jump(y: number) {
  const root = document.documentElement
  root.style.scrollBehavior = 'auto'
  window.scrollTo(0, y)
  requestAnimationFrame(() => root.style.removeProperty('scroll-behavior'))
}

const counted = (n: number) =>
  `${number(n)} ${n === 1 ? t('plugin') : t('plugins')}`

/**
 * The plugin directory: what narrows the list in the left column (the
 * collections, then Refine), and the search, sort, view and results in the
 * middle, which runs on over the empty right column. The toolbar is the
 * theme directory's too (DirectoryToolbar.tsx). The results are rows, or a
 * grid of cards.
 *
 * The build renders the first plugins of the whole community list. The
 * list itself (about 6,000 plugins, /data/plugins.json) loads once the page
 * is up, and every search, filter and sort after that is answered here, in
 * a few milliseconds, with no request. The address holds the whole query,
 * so a listing can be shared; it is replaced as it changes rather than
 * pushed, so Back leaves the directory, and coming Back to it from a
 * plugin finds the list as long and as far down as it was.
 */
export function PluginDirectory({
  nav,
  initial,
}: {
  nav: PluginNav
  initial: { items: Array<DirectoryEntry>; total: number; facets: Facets }
}) {
  const [query, setQuery] = useState<PluginQuery>(EMPTY_QUERY)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [all, setAll] = useState<Array<DirectoryEntry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const results = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const restore = useRef<number | null>(null)

  // The address's query, once the page is up: the first render has to be
  // the build's, or React throws the prerendered page away.
  useEffect(() => {
    const kept = history.state as Kept | null
    setQuery(readQuery(location.search))
    setShown(Math.max(PAGE_SIZE, kept?.pluginsShown ?? PAGE_SIZE))
    setMounted(true)
    restore.current = (kept?.pluginsY ?? kept?.scrollY) || null
    let live = true
    loadPluginList().then(
      (plugins) => live && setAll(plugins),
      () => live && setFailed(true),
    )
    // A collection picked in the left column swaps the address in place.
    const follow = () => {
      restore.current = null
      setQuery(readQuery(location.search))
      setShown(PAGE_SIZE)
      keep({ pluginsShown: PAGE_SIZE, pluginsY: 0 })
      const top = results.current?.getBoundingClientRect().top ?? 0
      if (top < 0) jump(window.scrollY + top - 96)
    }
    // Astro can overwrite scrollY when Back first lands on the short,
    // prerendered list. Keep our own position on the outgoing entry only.
    const save = () => {
      if (restore.current !== null) return
      if ((history.state as Kept | null)?.index === kept?.index)
        keep({ pluginsY: window.scrollY })
    }
    document.addEventListener('scrollend', save)
    document.addEventListener('astro:before-preparation', save)
    window.addEventListener('pagehide', save)
    window.addEventListener(LOCATION_EVENT, follow)
    return () => {
      live = false
      document.removeEventListener('scrollend', save)
      document.removeEventListener('astro:before-preparation', save)
      window.removeEventListener('pagehide', save)
      window.removeEventListener(LOCATION_EVENT, follow)
    }
  }, [])

  // The address follows the query, a search once typing pauses, anything
  // else at once.
  const typing = useRef(false)
  useEffect(() => {
    if (!mounted) return
    const search = writeQuery(query)
    if (search === location.search) return
    const address = location.href
    const write = () => {
      if (location.href === address)
        history.replaceState(history.state, '', `${location.pathname}${search}`)
    }
    if (!typing.current) return write()
    // A result can be opened before the last letter reaches the address.
    const wait = window.setTimeout(write, 300)
    document.addEventListener('astro:before-preparation', write)
    return () => {
      window.clearTimeout(wait)
      document.removeEventListener('astro:before-preparation', write)
    }
  }, [query, mounted])

  // Let the field paint the next letter before finding and drawing its cards.
  const deferred = useDeferredValue(query)
  const displayed = all ? deferred : query
  const listing = useMemo(
    () =>
      all
        ? queryPlugins(all, displayed)
        : isEmptyQuery(displayed)
          ? { items: initial.items, facets: initial.facets }
          : null,
    [all, displayed, initial],
  )
  const total = all ? (listing?.items.length ?? 0) : initial.total

  // Back from a plugin: once its rows are in, the list goes back to where
  // it was scrolled. Astro restores the position on arrival, but the rows
  // below the build's first ones aren't there yet then.
  useEffect(() => {
    if (!all || displayed !== query || restore.current === null) return
    const y = restore.current
    restore.current = null
    requestAnimationFrame(() => jump(y))
  }, [all, displayed, query])

  const change = (patch: Partial<PluginQuery>) => {
    restore.current = null
    typing.current = Object.keys(patch).join() === 'q'
    setShown(PAGE_SIZE)
    keep({ pluginsShown: PAGE_SIZE, pluginsY: 0 })
    setQuery((was) => ({ ...was, ...patch }))
  }
  // Clears the search and the filters, keeping the collection and the order.
  const reset = () =>
    change({ ...EMPTY_QUERY, category: query.category, sort: query.sort })

  // A collection picked in the left column or the sheet keeps the search
  // and the other filters, and brings the results' top into view.
  const pickCategory = (category: string | null) => {
    change({ category })
    const top = results.current?.getBoundingClientRect().top ?? 0
    if (top < 0) jump(window.scrollY + top - 96)
  }
  const collection = navItems(nav).find(
    (item) =>
      item.category !== undefined && item.category === displayed.category,
  )

  const showMore = () => {
    const next = shown + PAGE_SIZE
    setShown(next)
    keep({ pluginsShown: next })
    // Keyboard focus goes to the first of the plugins just shown.
    requestAnimationFrame(() =>
      list.current?.querySelectorAll<HTMLAnchorElement>('h3 a')[shown]?.focus(),
    )
  }

  const refined =
    Number(Boolean(query.category)) +
    Number(query.verified) +
    Number(query.installable) +
    Number(Boolean(query.tag))
  const facets = listing?.facets ?? initial.facets
  const items = listing?.items.slice(0, shown) ?? []
  const refine = (
    <Refine query={query} facets={facets} change={change} reset={reset} />
  )

  return (
    <>
      {/* Everything that narrows the list, in one place: the collections
          and Publish, then Refine. */}
      <PluginsNav
        nav={nav}
        active={{ key: listingKey(query.category), current: true }}
        onCategory={pickCategory}
      >
        {refine}
      </PluginsNav>

      {/* The results, in the middle column, under a title where the
          manual's is (DirectoryToolbar.tsx). */}
      <div className={directoryColumnClass}>
        <ListingHeading title={t('Plugins')} to="/plugins/">
          <p>
            {t(
              'Community plugins for Omarchy’s shell, from the plugin marketplace.',
            )}
          </p>
        </ListingHeading>

        <DirectoryToolbar
          toolbarRef={results}
          search={
            <SearchField
              value={query.q}
              onChange={(q) => change({ q })}
              placeholder={searchPlaceholder(
                listing ? total : 0,
                counted(total),
                t('Search plugins'),
              )}
              label={t('Search plugins by name, author, tag or description')}
              trailing={
                query.q ? (
                  <SearchHits
                    total={listing ? total : null}
                    text={counted(total)}
                    onClear={() => change({ q: '' })}
                  />
                ) : null
              }
            />
          }
          sort={
            <DirectorySort
              value={query.sort}
              options={SORT_OPTIONS}
              onChange={(sort) => change({ sort })}
            />
          }
          count={
            <DirectoryCount
              text={listing ? counted(total) : t('Loading plugins…')}
              group={listing && displayed.category ? collection?.label : null}
            />
          }
          filters={
            <DirectoryFilters
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              refined={refined}
              show={listing ? `${t('Show')} ${counted(total)}` : t('Done')}
            >
              <SheetCollections
                label={t('Plugins')}
                items={navItems(nav)
                  .filter((item) => item.category !== undefined)
                  .map((item) => ({
                    key: item.key,
                    label: item.label,
                    count: item.count ?? 0,
                    on: item.category === query.category,
                    divided: item.divided,
                    pick: () => change({ category: item.category ?? null }),
                  }))}
              />
              <SheetLink href="/plugins/publish/">
                {t('Publish a plugin')}
              </SheetLink>
              <div className={dividedClass}>{refine}</div>
            </DirectoryFilters>
          }
        />

        {failed && !all ? (
          <p role="alert" className="mt-6 text-[13px] text-text-secondary">
            {t(
              "The full plugin list didn't load, so search and filters aren't working. Check your connection and reload the page.",
            )}
          </p>
        ) : null}

        {listing === null ? (
          <Loading />
        ) : items.length === 0 ? (
          <DirectoryEmpty
            title={
              displayed.q.trim()
                ? `${t('No plugins match')} “${displayed.q.trim()}”`
                : t('No plugins match these filters')
            }
            onReset={reset}
          />
        ) : (
          <ol
            ref={list}
            aria-label={t('Plugins')}
            className={cn(directoryGridClass, 'pt-5')}
          >
            {items.map((plugin) => (
              <li key={plugin.path}>
                <PluginTile plugin={plugin} />
              </li>
            ))}
          </ol>
        )}

        {listing && total > items.length ? (
          <div className="mt-10 flex flex-col items-center gap-3 border-t border-border-subtle pt-8">
            <button
              type="button"
              onClick={showMore}
              disabled={!all}
              className="flex h-10 items-center border border-border-strong px-5 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96] disabled:opacity-60"
            >
              {t('Show more')}
            </button>
            <p className="font-mono text-[12px] text-text-muted tabular-nums">
              {number(items.length)} {t('of')} {number(total)}
            </p>
          </div>
        ) : null}
      </div>
    </>
  )
}

/** Refine: what narrows a collection down. A checkbox each, with how many
 *  plugins it would leave. The same in the left column and the sheet. */
function Refine({
  query,
  facets,
  change,
  reset,
}: {
  query: PluginQuery
  facets: Facets
  change: (patch: Partial<PluginQuery>) => void
  reset: () => void
}) {
  const refined = query.verified || query.installable || query.tag || query.q
  return (
    <div className={refineClass}>
      <RefineGroup label={t('Show only')}>
        <ul>
          <RefineOption
            on={query.verified}
            count={facets.verified}
            onClick={() => change({ verified: !query.verified })}
            mark={<VerifiedIcon className="size-3.5 shrink-0 text-brand" />}
          >
            {t('Verified')}
          </RefineOption>
          <RefineOption
            on={query.installable}
            count={facets.installable}
            onClick={() => change({ installable: !query.installable })}
            mark={
              <ConsoleIcon className="size-3.5 shrink-0 text-text-secondary" />
            }
          >
            {t('One-command install')}
          </RefineOption>
        </ul>
      </RefineGroup>
      {facets.tags.length ? (
        <RefineGroup label={t('Tags')}>
          <ul>
            {facets.tags.map(([tag, count]) => (
              <RefineOption
                key={tag}
                mono
                on={query.tag === tag}
                count={count}
                onClick={() => change({ tag: query.tag === tag ? null : tag })}
              >
                {tag}
              </RefineOption>
            ))}
          </ul>
        </RefineGroup>
      ) : null}
      {refined ? <RefineReset onClick={reset} /> : null}
    </div>
  )
}

/** Rows the shape of the ones on their way, while the list loads for an
 *  address that arrived with a search or filter. */
function Loading() {
  return (
    <ol
      aria-busy="true"
      aria-label={t('Loading plugins…')}
      className={cn(directoryGridClass, 'pt-5')}
    >
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="ring-1 ring-text/15">
          <Skeleton className="aspect-video w-full" />
          <div className="flex h-31 flex-col gap-2.5 px-4 pt-4">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="mt-1 h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </li>
      ))}
    </ol>
  )
}
