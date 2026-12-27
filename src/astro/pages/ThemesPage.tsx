import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { SVGProps } from 'react'
import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { ListingHeading } from '@/components/ListingHeading'
import { SearchField } from '@/components/SearchField'
import { CrossIcon } from '@/components/icons'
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
  refineRowClass,
  searchPlaceholder,
} from '@/components/DirectoryToolbar'
import { ThemeTile } from '@/components/ThemeTile'
import {
  PUBLISH_PATH,
  ThemesNav,
  collectionTitle,
  hueLabel,
  modeLabel,
} from '@/components/ThemesLayout'
import { cn } from '@/lib/utils'
import {
  COLLECTIONS,
  DEFAULT_QUERY,
  HUES,
  HUE_SWATCHES,
  SORTS,
  isRefined,
  parseQuery,
  queryString,
  refineCounts,
  selectThemes,
  topTags,
} from '@/lib/theme-directory'
import type { Mode, Sort, ThemeQuery } from '@/lib/theme-directory'
import { directory, themeCounts } from '@/astro/theme-directory-data'

/** Themes shown at first, and added by each "Show more". */
const PAGE = 36
/** Tags offered to refine by; search reaches the rest. */
const TAGS_SHOWN = 12

const sortLabel = (sort: Sort) =>
  sort === 'new' ? t('Newest') : sort === 'name' ? t('Name') : t('Popular')

const useBeforePaint =
  typeof document === 'undefined' ? useEffect : useLayoutEffect

/** Where the reader was: how many themes were shown and how far down the
 *  page, so Back from a theme lands there. Kept in the history entry itself,
 *  so a new visit starts at the top. */
type Kept = { themesShown?: number; themesY?: number }

const counted = (n: number) =>
  `${number(n)} ${n === 1 ? t('theme') : t('themes')}`

/**
 * The theme directory: the collections on the left, search and the themes
 * in the middle, and what refines them on the right, laid out the way a
 * manual chapter is. Every theme ships in the page's script, so search and
 * refining answer at once, and the whole view is kept in the address.
 */
export function ThemesPage() {
  const [query, setQuery] = useState<ThemeQuery>(DEFAULT_QUERY)
  const [shown, setShown] = useState(PAGE)
  const [sheet, setSheet] = useState(false)
  const restore = useRef<number | null>(null)

  // The server renders the default query; this address may hold another, and
  // this history entry may have been left further down.
  useBeforePaint(() => {
    const read = () => {
      setQuery(parseQuery(window.location.search))
    }
    read()
    const kept = window.history.state as Kept | null
    if (kept?.themesShown) {
      setShown(kept.themesShown)
      restore.current = kept.themesY ?? 0
    }
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])

  // Back on the page, once the themes it had are drawn again.
  useEffect(() => {
    if (restore.current === null) return
    const y = restore.current
    restore.current = null
    // A frame on, after the render the restored view asked for.
    requestAnimationFrame(() =>
      window.scrollTo({ top: y, behavior: 'instant' }),
    )
  })

  // Note the place when a scroll ends, and on the way to a theme.
  const shownNow = useRef(shown)
  shownNow.current = shown
  useEffect(() => {
    const index = (window.history.state as { index?: number } | null)?.index
    const save = () => {
      const entry = window.history.state as { index?: number } | null
      // Not before the place it had is back. On Back and Forward, the entry
      // is the next page's by now.
      if (restore.current !== null || !entry || entry.index !== index) return
      const kept: Kept = {
        themesShown: shownNow.current,
        themesY: window.scrollY,
      }
      window.history.replaceState({ ...entry, ...kept }, '')
    }
    // Saved while leaving, Chrome would load the page again on Back. Safari
    // before 26.2 has no scrollend.
    const settled = 'onscrollend' in window ? 'scrollend' : 'pagehide'
    document.addEventListener('astro:before-preparation', save)
    window.addEventListener(settled, save)
    return () => {
      document.removeEventListener('astro:before-preparation', save)
      window.removeEventListener(settled, save)
    }
  }, [])

  /** Keep the query in the address. */
  const writeAddress = (next: ThemeQuery) => {
    const { pathname, hash } = window.location
    window.history.replaceState(
      window.history.state,
      '',
      pathname + queryString(next) + hash,
    )
  }

  const update = (change: Partial<ThemeQuery>) => {
    const next = { ...query, ...change }
    setQuery(next)
    setShown(PAGE)
    writeAddress(next)
  }

  const results = useMemo(() => selectThemes(directory, query), [query])
  const counts = useMemo(() => refineCounts(directory, query), [query])
  const tags = useMemo(() => {
    const top = topTags(
      selectThemes(directory, {
        ...DEFAULT_QUERY,
        collection: query.collection,
      }),
      TAGS_SHOWN,
    )
    return [...query.tag.filter((tag) => !top.includes(tag)), ...top]
  }, [query.collection, query.tag])

  // Clears the search and the filters, keeping the collection and the order.
  const reset = () =>
    update({
      q: '',
      mode: null,
      hue: [],
      tag: [],
      video: false,
      author: null,
    })
  const list = results.slice(0, shown)
  const left = results.length - list.length
  // What the Filters button counts: the collection picked, and each filter.
  const refinements = [
    query.collection !== 'all',
    query.mode,
    query.hue.length,
    query.tag.length,
    query.video,
    query.author,
  ].filter(Boolean).length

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
      {/* Everything that narrows the directory is in the left column:
          the collections, then what refines them. On a phone or tablet it
          all moves into the Filters sheet. */}
      <ThemesNav
        active={query.collection}
        counts={themeCounts}
        onPick={(collection) => update({ collection })}
      >
        {refine}
      </ThemesNav>
      {/* The themes, in the middle column, under a title where the
          manual's is (DirectoryToolbar.tsx). */}
      <div className={directoryColumnClass}>
        <ListingHeading title={t('Themes')} to="/themes/">
          {/* The same as the plugin directory's line under its title. */}
          <p>
            {t('The themes Omarchy ships, and the ones its community made.')}
          </p>
        </ListingHeading>

        <div>
          <DirectoryToolbar
            search={
              <SearchField
                value={query.q}
                onChange={(q) => update({ q })}
                placeholder={searchPlaceholder(
                  results.length,
                  counted(results.length),
                  t('Search themes'),
                )}
                label={t('Search themes by name, author, tag or description')}
                trailing={
                  query.q ? (
                    <SearchHits
                      total={results.length}
                      text={counted(results.length)}
                      onClear={() => update({ q: '' })}
                    />
                  ) : null
                }
              />
            }
            sort={
              <DirectorySort
                value={query.sort}
                options={SORTS.map((sort) => ({
                  value: sort,
                  label: sortLabel(sort),
                }))}
                onChange={(sort) => update({ sort })}
              />
            }
            count={
              <DirectoryCount
                text={counted(results.length)}
                group={
                  [
                    query.collection !== 'all'
                      ? collectionTitle(query.collection)
                      : null,
                    query.author ? `${t('by')} ${query.author}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || null
                }
              />
            }
            filters={
              <DirectoryFilters
                open={sheet}
                onOpenChange={setSheet}
                refined={refinements}
                show={`${t('Show')} ${counted(results.length)}`}
              >
                <SheetCollections
                  label={t('Theme collections')}
                  items={COLLECTIONS.map((collection) => ({
                    key: collection,
                    label: collectionTitle(collection),
                    count: themeCounts[collection],
                    on: collection === query.collection,
                    pick: () => update({ collection }),
                  }))}
                />
                <SheetLink href={PUBLISH_PATH}>
                  {t('Publish a theme')}
                </SheetLink>
                <div className={dividedClass}>{refine}</div>
              </DirectoryFilters>
            }
          />
        </div>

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
            aria-label={t('Themes')}
            className={cn(directoryGridClass, 'mt-5')}
          >
            {list.map((theme) => (
              <li key={theme.slug}>
                <ThemeTile theme={theme} />
              </li>
            ))}
          </ol>
        )}

        {left > 0 ? (
          <div className="mt-10 flex flex-col items-center gap-3 border-t border-border-subtle pt-8">
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className="flex h-10 items-center border border-border-strong px-5 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96]"
            >
              {t('Show more')}
            </button>
            <p className="font-mono text-[12px] text-text-muted tabular-nums">
              {number(list.length)} {t('of')} {number(results.length)}
            </p>
          </div>
        ) : null}
      </div>
    </>
  )
}

type Counts = ReturnType<typeof refineCounts>

/** What refines the directory: an author, the mode, hues, video
 *  wallpapers and tags, each with how many themes picking it would leave. */
function Refine({
  query,
  counts,
  tags,
  update,
  reset,
}: {
  query: ThemeQuery
  counts: Counts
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
                  i > 0 && 'border-l border-border-strong',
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
                <span
                  className={cn(
                    'font-mono text-[11px] tabular-nums',
                    on ? 'text-brand-ink/70' : 'text-text-muted',
                  )}
                >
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

/** The Mode buttons' marks: a crescent for dark, a sun for light, Central
 *  Icons' IconMoon and IconSun (square, filled, radius 0). */
function MoonIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M22.0333 11.7226C20.8934 12.5273 19.5024 13 18.001 13C14.135 13 11.001 9.86598 11.001 5.99999C11.001 4.49859 11.4737 3.1076 12.2783 1.9677C12.1868 1.96523 12.095 1.96399 12.0029 1.96399C6.46119 1.96399 1.96875 6.45643 1.96875 11.9981C1.96875 17.5398 6.46119 22.0323 12.0029 22.0323C17.5446 22.0323 22.037 17.5398 22.037 11.9981C22.037 11.906 22.0358 11.8141 22.0333 11.7226Z"
        fill="currentColor"
      />
    </svg>
  )
}

function SunIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M13 1H11V4H13V1Z" fill="currentColor" />
      <path d="M13 20H11V23H13V20Z" fill="currentColor" />
      <path
        d="M20.4841 4.93005L18.3598 7.05427L16.9456 5.64005L19.0698 3.51584L20.4841 4.93005Z"
        fill="currentColor"
      />
      <path
        d="M7.05437 18.36L5.64016 16.9458L3.51594 19.07L4.93016 20.4842L7.05437 18.36Z"
        fill="currentColor"
      />
      <path d="M20 11H23V13H20V11Z" fill="currentColor" />
      <path d="M1 11V13H4V11H1Z" fill="currentColor" />
      <path
        d="M18.3598 16.9458L20.4841 19.07L19.0698 20.4842L16.9456 18.36L18.3598 16.9458Z"
        fill="currentColor"
      />
      <path
        d="M4.93016 3.51584L3.51594 4.93005L5.64016 7.05427L7.05437 5.64005L4.93016 3.51584Z"
        fill="currentColor"
      />
      <path
        d="M7.75736 7.75736C10.1005 5.41421 13.8995 5.41421 16.2426 7.75736C18.5858 10.1005 18.5858 13.8995 16.2426 16.2426C13.8995 18.5858 10.1005 18.5858 7.75736 16.2426C5.41421 13.8995 5.41421 10.1005 7.75736 7.75736Z"
        fill="currentColor"
      />
    </svg>
  )
}
