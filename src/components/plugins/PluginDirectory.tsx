import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Dialog as Sheet } from '@base-ui/react/dialog'
import { CheckIcon, CrossIcon } from '@/components/icons'
import { PageHeading } from '@/components/PageHeading'
import { SearchField } from '@/components/SearchField'
import {
  DirectoryCount,
  DirectorySort,
  DirectoryToolbar,
  DirectoryViewToggle,
  directoryColumnClass,
  directoryControlClass,
  directoryGridClass,
  pendingView,
  rememberView,
  rememberedView,
} from '@/components/DirectoryToolbar'
import type { DirectoryView } from '@/components/DirectoryToolbar'
import { PluginRow, PluginTile } from '@/components/plugins/PluginRow'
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
  PluginEntry,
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

/** The view an address asks for: `view=grid`, or a list when it says none. */
const viewIn = (search: string): DirectoryView | null => {
  const view = new URLSearchParams(search).get('view')
  return view === 'list' || view === 'grid' ? view : null
}

/** The address's search for a query and a view; a list is the default. */
const searchFor = (query: PluginQuery, view: DirectoryView) => {
  const search = writeQuery(query)
  if (view === 'list') return search
  return `${search ? `${search}&` : '?'}view=${view}`
}

/** The scroll position and how many plugins were shown, kept with the
 *  page's history entry so Back from a plugin finds the list as it was. */
type Kept = { scrollY?: number; pluginsShown?: number } | null

const keep = (patch: Kept) =>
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
  initial: { items: Array<PluginEntry>; total: number; facets: Facets }
}) {
  const [query, setQuery] = useState<PluginQuery>(EMPTY_QUERY)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [all, setAll] = useState<Array<PluginEntry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  // A list until the page is up, as the build renders it; then the
  // address's view, or the one last picked here.
  const [view, setView] = useState<DirectoryView>('list')
  const [mounted, setMounted] = useState(false)
  const results = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const restore = useRef<number | null>(null)

  // The address's query, once the page is up: the first render has to be
  // the build's, or React throws the prerendered page away.
  useEffect(() => {
    const kept = history.state as Kept
    setQuery(readQuery(location.search))
    setShown(Math.max(PAGE_SIZE, kept?.pluginsShown ?? PAGE_SIZE))
    setView(viewIn(location.search) ?? rememberedView('plugins', 'list'))
    setMounted(true)
    restore.current = kept?.scrollY || null
    let live = true
    loadPluginList().then(
      (plugins) => live && setAll(plugins),
      () => live && setFailed(true),
    )
    // A collection picked in the left column swaps the address in place.
    const follow = () => {
      setQuery(readQuery(location.search))
      setShown(PAGE_SIZE)
      keep({ pluginsShown: PAGE_SIZE })
      const top = results.current?.getBoundingClientRect().top ?? 0
      if (top < 0) jump(window.scrollY + top - 96)
    }
    window.addEventListener(LOCATION_EVENT, follow)
    return () => {
      live = false
      window.removeEventListener(LOCATION_EVENT, follow)
    }
  }, [])

  // The address follows the query and the view: a search once typing
  // pauses, anything else at once.
  const typing = useRef(false)
  useEffect(() => {
    if (!mounted) return
    const search = searchFor(query, view)
    if (search === location.search) return
    const write = () =>
      history.replaceState(history.state, '', `${location.pathname}${search}`)
    if (!typing.current) return write()
    const wait = window.setTimeout(write, 300)
    return () => window.clearTimeout(wait)
  }, [query, view, mounted])

  const pickView = (next: DirectoryView) => {
    typing.current = false
    setView(next)
    rememberView('plugins', next)
  }

  const listing = useMemo(
    () =>
      all
        ? queryPlugins(all, query)
        : isEmptyQuery(query)
          ? { items: initial.items, facets: initial.facets }
          : null,
    [all, query, initial],
  )
  const total = all ? (listing?.items.length ?? 0) : initial.total

  // Back from a plugin: once its rows are in, the list goes back to where
  // it was scrolled. Astro restores the position on arrival, but the rows
  // below the build's first ones aren't there yet then.
  useEffect(() => {
    if (!all || restore.current === null) return
    const y = restore.current
    restore.current = null
    requestAnimationFrame(() => jump(y))
  }, [all])

  const change = (patch: Partial<PluginQuery>) => {
    typing.current = Object.keys(patch).join() === 'q'
    setShown(PAGE_SIZE)
    keep({ pluginsShown: PAGE_SIZE })
    setQuery((was) => ({ ...was, ...patch }))
  }
  const reset = () => change({ ...EMPTY_QUERY, category: query.category })

  // A collection picked in the left column or the sheet keeps the search
  // and the other filters, and brings the results' top into view.
  const pickCategory = (category: string | null) => {
    change({ category })
    const top = results.current?.getBoundingClientRect().top ?? 0
    if (top < 0) jump(window.scrollY + top - 96)
  }
  const collection = navItems(nav).find(
    (item) => item.category !== undefined && item.category === query.category,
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
        <div className="mt-3 border-t border-border-subtle pt-3 pb-3">
          {refine}
        </div>
      </PluginsNav>

      {/* The results, in the middle column, under a title where the
          manual's is (DirectoryToolbar.tsx). */}
      <div className={directoryColumnClass}>
        <PageHeading title={t('Plugins')} to="/plugins/">
          <p className="mx-auto mt-4 max-w-2xl text-center text-[13px] leading-relaxed text-pretty text-text-secondary sm:text-sm">
            {t(
              'Community plugins for Omarchy’s shell, from the plugin marketplace.',
            )}
          </p>
        </PageHeading>

        <DirectoryToolbar
          countRef={results}
          search={
            <SearchField
              value={query.q}
              onChange={(q) => change({ q })}
              placeholder={t('Search plugins')}
              label={t('Search plugins by name, description, author or tag')}
              trailing={
                query.q ? (
                  <button
                    type="button"
                    onClick={() => change({ q: '' })}
                    aria-label={t('Clear search')}
                    className="relative flex size-6 items-center justify-center text-text-muted transition-colors duration-150 ease-out before:absolute before:-inset-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <CrossIcon className="size-4" />
                  </button>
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
          view={
            <DirectoryViewToggle
              value={view}
              onChange={pickView}
              pending={mounted ? undefined : pendingView.plugins.press}
            />
          }
          count={
            <DirectoryCount
              text={listing ? counted(total) : t('Loading plugins…')}
              group={listing && query.category ? collection?.label : null}
            />
          }
          filters={
            <Sheet.Root open={sheetOpen} onOpenChange={setSheetOpen}>
              <Sheet.Trigger
                className={cn(
                  directoryControlClass,
                  'items-center gap-2 px-3',
                  refined && 'border-text',
                )}
              >
                {t('Filters')}
                {refined ? (
                  <span className="text-brand tabular-nums">{refined}</span>
                ) : null}
              </Sheet.Trigger>
              <Sheet.Portal>
                <Sheet.Backdrop className="fixed inset-0 z-(--z-modal) bg-black/40 transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
                <Sheet.Popup className="fixed inset-x-0 bottom-0 z-(--z-modal) flex max-h-[85dvh] flex-col border-t border-border-strong bg-bg pb-[env(safe-area-inset-bottom)] text-text transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full motion-reduce:transition-none">
                  <div className="flex h-14 shrink-0 items-center justify-between border-b border-border-subtle px-4 sm:px-6">
                    <Sheet.Title className="font-mono text-[13px] text-text">
                      {t('Filters')}
                    </Sheet.Title>
                    <Sheet.Close
                      aria-label={t('Close')}
                      className="relative -mr-1 flex size-8 items-center justify-center text-text-secondary before:absolute before:-inset-1.5 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <CrossIcon className="size-5" />
                    </Sheet.Close>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-3 sm:px-3">
                    <Collections
                      nav={nav}
                      category={query.category}
                      pick={(category) => change({ category })}
                    />
                    <a
                      href="/plugins/publish/"
                      className="mt-3 flex min-h-11 items-center border-t border-border-subtle px-2 pt-3 text-[13px] text-text-secondary"
                    >
                      {t('Publish a plugin')}
                    </a>
                    <div className="mt-3 border-t border-border-subtle pt-3">
                      {refine}
                    </div>
                  </div>
                  <div className="shrink-0 border-t border-border-subtle p-4 sm:px-6">
                    <Sheet.Close className="flex h-11 w-full items-center justify-center bg-primary font-mono text-[13px] text-primary-foreground transition-[background-color,scale] duration-150 ease-out hover:bg-[color-mix(in_oklch,var(--color-primary)_85%,black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]">
                      {listing ? `${t('Show')} ${counted(total)}` : t('Done')}
                    </Sheet.Close>
                  </div>
                </Sheet.Popup>
              </Sheet.Portal>
            </Sheet.Root>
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
          <Empty query={query} onReset={reset} />
        ) : (
          <>
            {/* Until the page is up, both views, as the build renders them:
                the head script's mark shows the one picked (pendingView). */}
            {mounted ? null : (
              <ol
                aria-hidden="true"
                className={cn(
                  directoryGridClass,
                  'pt-6',
                  pendingView.plugins.grid,
                )}
              >
                {items.map((plugin) => (
                  <li key={plugin.id}>
                    <PluginTile plugin={plugin} />
                  </li>
                ))}
              </ol>
            )}
            <ol
              ref={list}
              aria-label={t('Plugins')}
              className={
                !mounted
                  ? cn(
                      'divide-y divide-border-subtle',
                      pendingView.plugins.list,
                    )
                  : view === 'grid'
                    ? cn(directoryGridClass, 'pt-6')
                    : 'divide-y divide-border-subtle'
              }
            >
              {items.map((plugin) => (
                <li key={plugin.id}>
                  {view === 'grid' ? (
                    <PluginTile plugin={plugin} />
                  ) : (
                    <PluginRow plugin={plugin} />
                  )}
                </li>
              ))}
            </ol>
          </>
        )}

        {listing && total > items.length ? (
          <div
            className={cn(
              'flex flex-col items-center gap-3 border-t border-border-subtle pt-8',
              !mounted
                ? pendingView.plugins.more
                : view === 'grid'
                  ? 'mt-10'
                  : 'mt-2',
            )}
          >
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

/** The collections, in the phone's Filters sheet: the left column's list,
 *  picked like the checkboxes below it. */
function Collections({
  nav,
  category,
  pick,
}: {
  nav: PluginNav
  category: string | null
  pick: (category: string | null) => void
}) {
  return (
    <div role="group" aria-label={t('Plugins')}>
      <ul>
        {navItems(nav)
          .filter((item) => item.category !== undefined)
          .map((item) => {
            const on = item.category === category
            return (
              <li
                key={item.key}
                className={
                  item.divided
                    ? 'mt-3 border-t border-border-subtle pt-3'
                    : undefined
                }
              >
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(item.category ?? null)}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 px-2 text-start text-[13px] text-text-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                    on && 'bg-surface-2 font-medium text-text',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
                    {number(item.count ?? 0)}
                  </span>
                </button>
              </li>
            )
          })}
      </ul>
    </div>
  )
}

/** Refine: what narrows a collection down. A checkbox each, with how many
 *  plugins it would leave. The same in the right column and the sheet. */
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
    <div className="flex flex-col gap-4">
      <Group>
        <Option
          on={query.verified}
          count={facets.verified}
          onClick={() => change({ verified: !query.verified })}
        >
          {t('Verified only')}
        </Option>
        <Option
          on={query.installable}
          count={facets.installable}
          onClick={() => change({ installable: !query.installable })}
        >
          {t('One-command install')}
        </Option>
      </Group>
      {facets.tags.length ? (
        <Group label={t('Tags')}>
          {facets.tags.map(([tag, count]) => (
            <Option
              key={tag}
              mono
              on={query.tag === tag}
              count={count}
              onClick={() => change({ tag: query.tag === tag ? null : tag })}
            >
              {tag}
            </Option>
          ))}
        </Group>
      ) : null}
      <div className="px-2">
        <button
          type="button"
          onClick={reset}
          disabled={!refined}
          className="py-1.5 font-mono text-[12px] text-text-secondary underline decoration-border-strong underline-offset-3 transition-colors duration-150 ease-out hover:text-text hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:no-underline disabled:opacity-50"
        >
          {t('Reset')}
        </button>
      </div>
    </div>
  )
}

function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      {label ? (
        <p
          aria-hidden="true"
          className="px-2 py-1.5 font-mono text-[12px] leading-snug text-text-muted"
        >
          {label}
        </p>
      ) : null}
      <ul>{children}</ul>
    </div>
  )
}

/** A checkbox row, as "On this page" sets its sections: the chosen one in a
 *  heavier weight, a hidden bold copy holding its width. 44px tall on touch
 *  screens. */
function Option({
  on,
  onClick,
  count,
  mono,
  children,
}: {
  on: boolean
  onClick: () => void
  count: number
  mono?: boolean
  children: ReactNode
}) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={onClick}
        className={cn(
          'flex w-full items-center gap-2 px-2 py-1.5 text-start text-[13px] leading-snug transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11',
          on ? 'text-text' : 'text-text-secondary hover:text-text',
          mono && 'font-mono text-[12px]',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-3.5 shrink-0 items-center justify-center border',
            on ? 'border-brand bg-brand text-bg' : 'border-border-strong',
          )}
        >
          {on ? <CheckIcon className="size-3" /> : null}
        </span>
        <span className="grid min-w-0">
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1 truncate font-medium"
          >
            {children}
          </span>
          <span
            className={cn(
              'col-start-1 row-start-1 truncate',
              on && 'font-medium',
            )}
          >
            {children}
          </span>
        </span>
        <span className="ml-auto shrink-0 font-mono text-[11px] text-text-muted tabular-nums">
          {number(count)}
        </span>
      </button>
    </li>
  )
}

/** Rows the shape of the ones on their way, while the list loads for an
 *  address that arrived with a search or filter. */
function Loading() {
  return (
    <ol
      aria-busy="true"
      aria-label={t('Loading plugins…')}
      className="divide-y divide-border-subtle"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex items-center gap-4 py-3.5 sm:gap-5">
          <Skeleton className="aspect-video w-24 shrink-0 sm:w-32" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </li>
      ))}
    </ol>
  )
}

function Empty({
  query,
  onReset,
}: {
  query: PluginQuery
  onReset: () => void
}) {
  return (
    <div className="py-16 text-center">
      <p className="text-[15px] text-text">
        {query.q.trim()
          ? `${t('No plugins match')} “${query.q.trim()}”`
          : t('No plugins match these filters')}
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 font-mono text-[13px] text-text underline decoration-border-strong underline-offset-3 transition-colors duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t('Reset the search and filters')}
      </button>
    </div>
  )
}
