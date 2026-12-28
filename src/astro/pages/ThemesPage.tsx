import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { countClass } from '@/components/DirectoryNav'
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
  refineRowClass,
} from '@/components/DirectoryToolbar'
import { ListingHeading } from '@/components/ListingHeading'
import {
  ThemesNav,
  collectionTitle,
  hueLabel,
  modeLabel,
  themeItems,
} from '@/components/ThemesNav'
import { ThemeTile } from '@/components/ThemeTile'
import { CrossIcon, MoonIcon, SunIcon } from '@/components/icons'
import { directory, themeCounts } from '@/astro/theme-directory-data'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  DEFAULT_QUERY,
  HUES,
  HUE_SWATCHES,
  isRefined,
  parseQuery,
  queryString,
  refineCounts,
  selectThemes,
  topTags,
} from '@/lib/theme-directory'
import type { Collection, Mode, Sort, ThemeQuery } from '@/lib/theme-directory'
import { cn } from '@/lib/utils'

/** Themes shown at first, and added by each "Show more". */
const PAGE = 36
/** Tags offered to refine by; search reaches the rest. */
const TAGS_SHOWN = 12

const SORTS: Array<{ value: Sort; label: string }> = [
  { value: 'popular', label: t('Popular') },
  { value: 'new', label: t('Newest') },
  { value: 'name', label: t('Name') },
]

const useBeforePaint =
  typeof document === 'undefined' ? useEffect : useLayoutEffect

/** Where the reader was, kept in the history entry for the way back. */
type Kept = { themesShown?: number; themesY?: number }

const counted = (n: number) =>
  `${number(n)} ${n === 1 ? t('theme') : t('themes')}`

/** The theme directory. Every theme is in the page's script, so search and
 *  filters answer at once, and the address holds the whole view. */
export function ThemesPage() {
  const [query, setQuery] = useState<ThemeQuery>(DEFAULT_QUERY)
  const [shown, setShown] = useState(PAGE)
  const toolbar = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const restore = useRef<number | null>(null)

  // The server renders the default view. This address may hold another, and
  // this history entry may have been left further down.
  useBeforePaint(() => {
    const read = () => setQuery(parseQuery(window.location.search))
    read()
    const kept = window.history.state as Kept | null
    if (kept?.themesShown) {
      setShown(kept.themesShown)
      restore.current = kept.themesY ?? 0
    }
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])

  // Back in place, once the themes it had are drawn again.
  useEffect(() => {
    if (restore.current === null) return
    const top = restore.current
    restore.current = null
    requestAnimationFrame(() => window.scrollTo({ top, behavior: 'instant' }))
  })

  const shownNow = useRef(shown)
  shownNow.current = shown
  useEffect(() => {
    const save = (event: Event) => {
      const entry = window.history.state as object | null
      // On Back and Forward, the entry is the next page's by now.
      if (
        !entry ||
        ('navigationType' in event && event.navigationType === 'traverse')
      )
        return
      const kept: Kept = {
        themesShown: shownNow.current,
        themesY: window.scrollY,
      }
      window.history.replaceState({ ...entry, ...kept }, '')
    }
    document.addEventListener('astro:before-preparation', save)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('astro:before-preparation', save)
      window.removeEventListener('pagehide', save)
    }
  }, [])

  const update = (change: Partial<ThemeQuery>) => {
    const top = toolbar.current?.getBoundingClientRect().top ?? 0
    if (top < 0)
      window.scrollTo({ top: window.scrollY + top - 96, behavior: 'instant' })
    const next = { ...query, ...change }
    setQuery(next)
    setShown(PAGE)
    const { pathname, hash } = window.location
    window.history.replaceState(
      window.history.state,
      '',
      pathname + queryString(next) + hash,
    )
  }

  const results = useMemo(() => selectThemes(directory, query), [query])
  const counts = useMemo(() => refineCounts(directory, query), [query])
  const tags = useMemo(() => {
    const { collection, tag } = query
    const top = topTags(
      selectThemes(directory, { ...DEFAULT_QUERY, collection }),
      TAGS_SHOWN,
    )
    return [...tag.filter((picked) => !top.includes(picked)), ...top]
  }, [query])

  // Keeps the collection and the order.
  const reset = () =>
    update({
      ...DEFAULT_QUERY,
      collection: query.collection,
      sort: query.sort,
    })
  const pick = (key: string) => update({ collection: key as Collection })
  const found = counted(results.length)

  const refine = (
    <Refine
      query={query}
      counts={counts}
      tags={tags}
      update={update}
      reset={isRefined(query) ? reset : null}
    />
  )

  return (
    <>
      <ThemesNav
        active={query.collection}
        counts={themeCounts}
        onPick={pick}
        filters
      >
        {refine}
      </ThemesNav>
      <div data-manual-content className={directoryColumnClass}>
        <ListingHeading title={t('Themes')} to="/themes/">
          {t('The themes Omarchy ships, and the ones its community made.')}
        </ListingHeading>

        <DirectoryToolbar
          toolbarRef={toolbar}
          query={query.q}
          onSearch={(q) => update({ q })}
          label={t('Search themes by name, author, tag or description')}
          placeholder={t('Search themes')}
          total={results.length}
          text={found}
          status={[
            found,
            query.collection !== 'all' && collectionTitle(query.collection),
            query.author && `${t('by')} ${query.author}`,
          ]
            .filter(Boolean)
            .join(' · ')}
          sort={query.sort}
          sorts={SORTS}
          onSort={(sort) => update({ sort })}
        >
          <DirectoryFilters
            refined={
              [
                query.collection !== 'all',
                query.mode,
                query.hue.length,
                query.tag.length,
                query.video,
                query.author,
              ].filter(Boolean).length
            }
            show={`${t('Show')} ${found}`}
            items={themeItems(themeCounts)}
            active={query.collection}
            onPick={pick}
          >
            {refine}
          </DirectoryFilters>
        </DirectoryToolbar>

        {results.length === 0 ? (
          <DirectoryEmpty
            title={
              query.q.trim()
                ? `${t('No themes match')} “${query.q.trim()}”`
                : t('No themes match these filters')
            }
            onReset={reset}
          />
        ) : (
          <ol
            ref={list}
            aria-label={t('Themes')}
            className={cn(directoryGridClass, 'mt-5')}
          >
            {results.slice(0, shown).map((theme) => (
              <li key={theme.slug}>
                <ThemeTile theme={theme} />
              </li>
            ))}
          </ol>
        )}
        <ShowMore
          shown={Math.min(shown, results.length)}
          total={results.length}
          onClick={() => {
            setShown(shown + PAGE)
            requestAnimationFrame(() =>
              list.current
                ?.querySelectorAll<HTMLAnchorElement>('h3 a')
                [shown]?.focus(),
            )
          }}
        />
      </div>
    </>
  )
}

function Refine({
  query,
  counts,
  tags,
  update,
  reset,
}: {
  query: ThemeQuery
  counts: ReturnType<typeof refineCounts>
  tags: string[]
  update: (change: Partial<ThemeQuery>) => void
  reset: (() => void) | null
}) {
  const toggle = <T,>(items: T[], item: T) =>
    items.includes(item) ? items.filter((x) => x !== item) : [...items, item]
  return (
    <div className={refineClass}>
      {query.author ? (
        <RefineGroup label={t('Author')}>
          <button
            type="button"
            onClick={() => update({ author: null })}
            aria-label={`${t('Remove')}: ${query.author}`}
            className={cn(refineRowClass, 'text-text')}
          >
            <span className="min-w-0 flex-1 truncate font-medium">
              {query.author}
            </span>
            <CrossIcon aria-hidden="true" className="size-4 text-text-muted" />
          </button>
        </RefineGroup>
      ) : null}

      <RefineGroup label={t('Mode')}>
        <div className="mx-2 mt-1 grid grid-cols-2 border border-border-strong">
          {(['dark', 'light'] as Mode[]).map((mode, i) => {
            const on = query.mode === mode
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={on}
                onClick={() => update({ mode: on ? null : mode })}
                className={cn(
                  'flex min-h-9 items-center justify-center gap-2 text-[13px] pointer-coarse:min-h-11 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  i > 0 && 'border-s border-border-strong',
                  on
                    ? 'bg-brand-fill text-brand-ink'
                    : 'text-text-secondary hover:bg-surface-2 hover:text-text',
                )}
              >
                {mode === 'dark' ? (
                  <MoonIcon className="size-4 shrink-0" />
                ) : (
                  <SunIcon className="size-4 shrink-0" />
                )}
                {modeLabel(mode)}
                <span className={cn(countClass, on && 'text-brand-ink/70')}>
                  {number(counts.mode[mode] ?? 0)}
                </span>
              </button>
            )
          })}
        </div>
      </RefineGroup>

      <RefineGroup label={t('Color')}>
        <ul>
          {HUES.map((hue) => (
            <RefineOption
              key={hue}
              on={query.hue.includes(hue)}
              count={counts.hue[hue] ?? 0}
              swatch={HUE_SWATCHES[hue]}
              onClick={() => update({ hue: toggle(query.hue, hue) })}
            >
              {hueLabel(hue)}
            </RefineOption>
          ))}
        </ul>
      </RefineGroup>

      <RefineGroup label={t('Wallpapers')}>
        <ul>
          <RefineOption
            on={query.video}
            count={counts.video}
            onClick={() => update({ video: !query.video })}
          >
            {t('Has video wallpapers')}
          </RefineOption>
        </ul>
      </RefineGroup>

      {tags.length ? (
        <RefineGroup label={t('Tags')}>
          <ul>
            {tags.map((tag) => (
              <RefineOption
                key={tag}
                mono
                on={query.tag.includes(tag)}
                count={counts.tag[tag] ?? 0}
                onClick={() => update({ tag: toggle(query.tag, tag) })}
              >
                {tag}
              </RefineOption>
            ))}
          </ul>
        </RefineGroup>
      ) : null}

      {reset ? <RefineReset onClick={reset} /> : null}
    </div>
  )
}
