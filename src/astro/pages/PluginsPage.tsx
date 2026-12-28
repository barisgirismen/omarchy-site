import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import {
  DirectoryEmpty,
  DirectoryFilters,
  DirectoryToolbar,
  RefineGroup,
  RefineOption,
  RefineReset,
  ShowMore,
  directoryColumnClass,
  directoryGridClass,
  refineClass,
} from '@/components/DirectoryToolbar'
import { ListingHeading } from '@/components/ListingHeading'
import { PluginTile } from '@/components/PluginTile'
import { ALL, PluginsNav, pluginItems } from '@/components/PluginsNav'
import { ConsoleIcon, VerifiedIcon } from '@/components/icons'
import { Skeleton } from '@/components/ui/skeleton'
import { loadPluginList } from '@/astro/directory-client'
import type { FirstPlugins, PluginCounts } from '@/astro/plugins-data'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  EMPTY_QUERY,
  PAGE_SIZE,
  isEmptyQuery,
  queryPlugins,
  readQuery,
  writeQuery,
} from '@/lib/plugin-catalogue'
import type {
  DirectoryEntry,
  Facets,
  PluginQuery,
  PluginSort,
} from '@/lib/plugin-catalogue'
import { cn } from '@/lib/utils'

const SORTS: Array<{ value: PluginSort; label: string }> = [
  { value: 'popular', label: t('Popular') },
  { value: 'newest', label: t('Newest') },
  { value: 'updated', label: t('Recently updated') },
  { value: 'name', label: t('Name') },
]

/** Where the reader was, kept in the history entry for the way back. */
type Kept = {
  index: number
  scrollY: number
  pluginsShown?: number
  pluginsY?: number
}

const keep = (patch: Partial<Kept>) =>
  history.replaceState({ ...(history.state as object), ...patch }, '')

const jump = (top: number) => window.scrollTo({ top, behavior: 'instant' })

const counted = (n: number) =>
  `${number(n)} ${n === 1 ? t('plugin') : t('plugins')}`

/** The plugin directory. The build renders the first plugins. The whole list
 *  loads once the page is up, and answers every search and filter after that.
 *  The address holds the whole view. */
export function PluginsPage({
  counts,
  first,
}: {
  counts: PluginCounts
  first: FirstPlugins
}) {
  const [query, setQuery] = useState<PluginQuery>(EMPTY_QUERY)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [all, setAll] = useState<Array<DirectoryEntry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [mounted, setMounted] = useState(false)
  const results = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const restore = useRef<number | null>(null)

  // The first render has to be the build's. This address may hold another
  // view, and this history entry may have been left further down.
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
    // Astro can overwrite scrollY when Back first lands on the short,
    // prerendered list. Keep our own position on the outgoing entry only.
    const save = () => {
      if (restore.current !== null) return
      if ((history.state as Kept | null)?.index === kept?.index)
        keep({ pluginsY: window.scrollY })
    }
    document.addEventListener('scrollend', save)
    document.addEventListener('astro:before-preparation', save)
    return () => {
      live = false
      document.removeEventListener('scrollend', save)
      document.removeEventListener('astro:before-preparation', save)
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
          ? first
          : null,
    [all, displayed, first],
  )
  const total = all ? (listing?.items.length ?? 0) : first.total

  // Back in place, once the plugins it had are drawn again.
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
  // Keeps the collection and the order.
  const reset = () =>
    change({ ...EMPTY_QUERY, category: query.category, sort: query.sort })

  const active = query.category ?? ALL
  const pick = (key: string) => {
    change({ category: key === ALL ? null : key })
    const top = results.current?.getBoundingClientRect().top ?? 0
    if (top < 0) jump(window.scrollY + top - 96)
  }

  const showMore = () => {
    const next = shown + PAGE_SIZE
    setShown(next)
    keep({ pluginsShown: next })
    // Keyboard focus goes to the first of the plugins just shown.
    requestAnimationFrame(() =>
      list.current?.querySelectorAll<HTMLAnchorElement>('h3 a')[shown]?.focus(),
    )
  }

  const facets = listing?.facets ?? first.facets
  const items = listing?.items.slice(0, shown) ?? []
  const refine = (
    <Refine query={query} facets={facets} change={change} reset={reset} />
  )

  const collections = pluginItems(counts)
  const found = counted(total)

  return (
    <>
      <PluginsNav active={active} counts={counts} onPick={pick} filters>
        {refine}
      </PluginsNav>
      <div data-manual-content className={directoryColumnClass}>
        <ListingHeading title={t('Plugins')} to="/plugins/">
          {t(
            'Community plugins for Omarchy’s shell, from the plugin marketplace.',
          )}
        </ListingHeading>

        <DirectoryToolbar
          toolbarRef={results}
          query={query.q}
          onSearch={(q) => change({ q })}
          label={t('Search plugins by name, author, tag or description')}
          placeholder={t('Search plugins')}
          total={listing ? total : null}
          text={found}
          status={
            !listing
              ? failed
                ? ''
                : t('Loading plugins…')
              : displayed.category
                ? `${found} · ${collections.find(({ key }) => key === displayed.category)?.label}`
                : found
          }
          sort={query.sort}
          sorts={SORTS}
          onSort={(sort) => change({ sort })}
        >
          <DirectoryFilters
            refined={
              [
                query.category,
                query.verified,
                query.installable,
                query.tag,
              ].filter(Boolean).length
            }
            show={listing ? `${t('Show')} ${found}` : t('Done')}
            items={collections}
            active={active}
            onPick={pick}
          >
            {refine}
          </DirectoryFilters>
        </DirectoryToolbar>

        {failed && !all ? (
          <p role="alert" className="mt-6 text-[13px] text-text-secondary">
            {t(
              "The full plugin list didn't load, so search and filters aren't working. Check your connection and reload the page.",
            )}
          </p>
        ) : null}

        {listing === null ? (
          failed ? null : (
            <Loading />
          )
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

        {listing ? (
          <ShowMore
            shown={items.length}
            total={total}
            onClick={showMore}
            disabled={!all}
          />
        ) : null}
      </div>
    </>
  )
}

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

/** For an address that came with a search or filter, until the list loads. */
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
