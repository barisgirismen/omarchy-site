import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, SVGProps } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { PageHeading } from '@/components/PageHeading'
import { SearchField } from '@/components/SearchField'
import { CrossIcon } from '@/components/icons'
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
import { ThemeRow, ThemeTile } from '@/components/ThemeTile'
import {
  CollectionLinks,
  ThemesNav,
  collectionTitle,
  hueLabel,
  modeLabel,
} from '@/components/ThemesLayout'
import { cn } from '@/lib/utils'
import {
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

/** Where the reader was in this history entry: how many themes were
 *  shown and how far down the page, so Back from a theme lands there.
 *  Keyed by the entry Astro's router numbers, so a new visit starts at
 *  the top. */
const placeKey = () => {
  const index = (window.history.state as { index?: number } | null)?.index
  return index === undefined ? null : `themes-place:${index}`
}

const quietLink =
  'inline-flex min-h-10 items-center text-[13px] text-text-secondary underline decoration-border-strong underline-offset-4 transition-colors duration-150 ease-out hover:text-text hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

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
  const [view, setView] = useState<DirectoryView>('grid')
  // False until the address and the view kept here have been read: until
  // then the page is the server's, with both views (see pendingView).
  const [settled, setSettled] = useState(false)
  const restore = useRef<number | null>(null)

  // The server renders the default view; the address may ask for another,
  // and this history entry may have been left further down.
  useBeforePaint(() => {
    const read = () => {
      setQuery(parseQuery(window.location.search))
      const asked = new URLSearchParams(window.location.search).get('view')
      setView(
        asked === 'list' || asked === 'grid'
          ? asked
          : rememberedView('themes', 'grid'),
      )
      setSettled(true)
    }
    read()
    const key = placeKey()
    const saved = key ? sessionStorage.getItem(key) : null
    if (saved) {
      const place = JSON.parse(saved) as { shown: number; y: number }
      setShown(Math.max(PAGE, place.shown))
      restore.current = place.y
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

  // Note the place on the way out, to a theme or anywhere else.
  const shownNow = useRef(shown)
  shownNow.current = shown
  useEffect(() => {
    const save = () => {
      const key = placeKey()
      if (key)
        sessionStorage.setItem(
          key,
          JSON.stringify({ shown: shownNow.current, y: window.scrollY }),
        )
    }
    document.addEventListener('astro:before-preparation', save)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('astro:before-preparation', save)
      window.removeEventListener('pagehide', save)
    }
  }, [])

  /** Keep the view in the address: the query, and the list view when
   *  that's the one on show (the grid is the default). */
  const writeAddress = (next: ThemeQuery, nextView: DirectoryView) => {
    const search = queryString(next)
    const listed = nextView === 'list' ? 'view=list' : ''
    const both = [search.slice(1), listed].filter(Boolean).join('&')
    const { pathname, hash } = window.location
    window.history.replaceState(
      window.history.state,
      '',
      pathname + (both ? `?${both}` : '') + hash,
    )
  }

  const update = (change: Partial<ThemeQuery>) => {
    const next = { ...query, ...change }
    setQuery(next)
    setShown(PAGE)
    writeAddress(next, view)
  }

  const pickView = (next: DirectoryView) => {
    setView(next)
    rememberView('themes', next)
    writeAddress(query, next)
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
  const refinements = [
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
        <PageHeading title={t('Themes')} to="/themes/">
          {/* The same as the plugin directory's line under its title. */}
          <p className="mx-auto mt-4 max-w-2xl text-center text-[13px] leading-relaxed text-pretty text-text-secondary sm:text-sm">
            {t('The themes Omarchy ships, and the ones its community made.')}
          </p>
        </PageHeading>

        <div>
          <DirectoryToolbar
            search={
              <SearchField
                value={query.q}
                onChange={(q) => update({ q })}
                placeholder={t('Search themes')}
                label={t('Search themes by name, author, tag or description')}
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
            view={
              <DirectoryViewToggle
                value={view}
                onChange={pickView}
                pending={settled ? undefined : pendingView.themes.press}
              />
            }
            count={
              <DirectoryCount
                text={`${number(results.length)} ${results.length === 1 ? t('theme') : t('themes')}`}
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
              <Dialog.Root open={sheet} onOpenChange={setSheet}>
                <Dialog.Trigger
                  className={cn(
                    directoryControlClass,
                    'items-center gap-2 px-3.5 transition-[border-color,scale] active:scale-[0.96]',
                  )}
                >
                  {t('Filters')}
                  {refinements ? (
                    <span className="text-brand tabular-nums">
                      {number(refinements)}
                    </span>
                  ) : null}
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Backdrop className="fixed inset-0 z-(--z-modal) bg-black/40 transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
                  <Dialog.Popup className="fixed inset-x-0 bottom-0 z-(--z-modal) flex max-h-[85dvh] flex-col border-t border-border-strong bg-bg pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full motion-reduce:transition-none">
                    <div className="flex items-center justify-between border-b border-border-subtle py-1 pr-1 pl-4">
                      <Dialog.Title className="font-mono text-[13px] font-normal text-text">
                        {t('Filters')}
                      </Dialog.Title>
                      <Dialog.Close
                        aria-label={t('Close')}
                        className="flex size-11 items-center justify-center text-text-secondary transition-colors duration-150 ease-out hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <CrossIcon className="size-5" />
                      </Dialog.Close>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
                      <Group label={t('Collection')}>
                        <CollectionLinks
                          active={query.collection}
                          counts={themeCounts}
                          onPick={(collection) => update({ collection })}
                        />
                      </Group>
                      <div className="mt-5">{refine}</div>
                    </div>
                    <div className="border-t border-border-subtle p-3">
                      <Dialog.Close className="flex min-h-11 w-full items-center justify-center gap-2 bg-brand-fill font-mono text-[13px] text-brand-ink transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]">
                        {t('Show themes')}
                        <span className="tabular-nums opacity-70">
                          {number(results.length)}
                        </span>
                      </Dialog.Close>
                    </div>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            }
          />
        </div>

        {results.length === 0 ? (
          <div className="mt-6 border border-border-subtle px-6 py-12 text-center">
            <p className="text-[15px] text-text">{t('No themes match.')}</p>
            <button
              type="button"
              onClick={() => update({ ...DEFAULT_QUERY, sort: query.sort })}
              className={cn(quietLink, 'mt-2')}
            >
              {t('Show all themes')}
            </button>
          </div>
        ) : view === 'list' || !settled ? (
          <ol
            aria-label={t('Themes')}
            aria-hidden={settled ? undefined : true}
            className={cn(
              'divide-y divide-border-subtle',
              !settled && pendingView.themes.list,
            )}
          >
            {list.map((theme) => (
              <li key={theme.slug}>
                <ThemeRow
                  theme={theme}
                  onAuthor={(author) => update({ author })}
                />
              </li>
            ))}
          </ol>
        ) : null}
        {list.length > 0 && (view === 'grid' || !settled) ? (
          <ol
            aria-label={t('Themes')}
            className={cn(
              directoryGridClass,
              'mt-6',
              !settled && pendingView.themes.grid,
            )}
          >
            {list.map((theme) => (
              <li key={theme.slug}>
                <ThemeTile
                  theme={theme}
                  onAuthor={(author) => update({ author })}
                />
              </li>
            ))}
          </ol>
        ) : null}

        {left > 0 ? (
          <div
            className={cn(
              'mt-2 flex flex-col items-center gap-3 border-t border-border-subtle pt-8',
              !settled ? pendingView.themes.more : view === 'grid' && 'mt-10',
            )}
          >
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

const rowClass =
  'flex w-full items-center gap-2.5 px-2 py-1.5 text-left text-[13px] leading-snug pointer-coarse:min-h-11 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default'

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
    <div className="flex flex-col gap-5 pb-4">
      {query.author ? (
        <Group label={t('Author')}>
          <button
            type="button"
            onClick={() => update({ author: null })}
            aria-label={`${t('Remove')}: ${query.author}`}
            className={cn(rowClass, 'text-text')}
          >
            <span className="min-w-0 flex-1 truncate font-medium">
              {query.author}
            </span>
            <CrossIcon aria-hidden="true" className="size-4 text-text-muted" />
          </button>
        </Group>
      ) : null}

      <Group label={t('Mode')}>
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
                    'text-xs tabular-nums',
                    on ? 'text-brand-ink/70' : 'text-text-muted',
                  )}
                >
                  {number(counts.mode[mode] ?? 0)}
                </span>
              </button>
            )
          })}
        </div>
      </Group>

      <Group label={t('Color')}>
        <ul>
          {HUES.map((hue) => (
            <Option
              key={hue}
              on={query.hue.includes(hue)}
              count={counts.hue[hue] ?? 0}
              swatch={HUE_SWATCHES[hue]}
              onClick={() => update({ hue: toggle(query.hue, hue) })}
            >
              {hueLabel(hue)}
            </Option>
          ))}
        </ul>
      </Group>

      <Group label={t('Wallpapers')}>
        <ul>
          <Option
            on={query.video}
            count={counts.video}
            onClick={() => update({ video: !query.video })}
          >
            {t('Has video wallpapers')}
          </Option>
        </ul>
      </Group>

      {tags.length ? (
        <Group label={t('Tags')}>
          <ul>
            {tags.map((tag) => (
              <Option
                key={tag}
                on={query.tag.includes(tag)}
                count={counts.tag[tag] ?? 0}
                onClick={() => update({ tag: toggle(query.tag, tag) })}
              >
                {tag}
              </Option>
            ))}
          </ul>
        </Group>
      ) : null}

      {reset ? (
        <button
          type="button"
          onClick={reset}
          className={cn(quietLink, 'ml-2 self-start')}
        >
          {t('Reset')}
        </button>
      ) : null}
    </div>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p
        aria-hidden="true"
        className="px-2 py-1.5 font-mono text-[13px] leading-snug text-text-muted"
      >
        {label}
      </p>
      {children}
    </div>
  )
}

/**
 * One way to refine, on or off. An option that's on is set in a heavier
 * weight, over a hidden bold copy that holds the row's width, as "On this
 * page" does, and its square is ringed or filled. One that would leave
 * nothing stays in place, dimmed.
 */
function Option({
  on,
  count,
  swatch,
  onClick,
  children,
}: {
  on: boolean
  count: number
  swatch?: string
  onClick: () => void
  children: ReactNode
}) {
  const empty = count === 0 && !on
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        disabled={empty}
        aria-pressed={on}
        className={cn(
          rowClass,
          on
            ? 'text-text'
            : empty
              ? 'text-text-muted'
              : 'text-text-secondary hover:text-text',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-3 shrink-0',
            swatch ? 'img-outlined' : 'border border-border-strong',
            on && 'ring-1 ring-text ring-offset-2 ring-offset-bg',
            on && !swatch && 'border-text bg-text',
          )}
          style={swatch ? { background: swatch } : undefined}
        />
        <span className="grid min-w-0 flex-1">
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
        <span className="shrink-0 text-xs text-text-muted tabular-nums">
          {number(count)}
        </span>
      </button>
    </li>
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
