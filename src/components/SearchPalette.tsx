import { t } from '@/i18n/site'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useNavigate } from '@tanstack/react-router'
import { SearchIcon } from '@/components/icons'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { SearchEntry } from '@/lib/content'
import { getSearchIndex } from '@/lib/content'
import type { SearchHit } from '@/lib/search'
import { KIND_LABEL, OPEN_SEARCH_EVENT, searchAll } from '@/lib/search'
import type { MenuItem } from '@/lib/menu'
import { everyRow, filterRows, menuParent, opensMenu } from '@/lib/menu'

/**
 * Site-wide search: one field, and what it finds, grouped by kind. The
 * site's own pages come first (Brand, Patrons, Doctrine: the places people
 * look for by name), then the manual, the news and the themes. Nothing is
 * listed until something is typed, and nothing nests: every row is a place.
 */

const typing = (el: HTMLElement | null) =>
  !!el &&
  (el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable)

/** The site's own pages: every place in the menu that is a destination,
 *  not a submenu or a language. */
const PAGES = everyRow().filter(
  (item) => !item.locale && !opensMenu(item) && (item.to || item.href),
)

type Row = { sort: 'page'; item: MenuItem } | { sort: 'hit'; hit: SearchHit }
type Group = { label: string; rows: Row[] }

const MAX_PAGES = 5

/** The query's first match in `text`, split for marking. */
function marked(text: string, query: string) {
  const term = query.trim().toLowerCase().split(/\s+/)[0]
  const at = term ? text.toLowerCase().indexOf(term) : -1
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent text-brand">
        {text.slice(at, at + term.length)}
      </mark>
      {text.slice(at + term.length)}
    </>
  )
}

export function SearchPalette() {
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  // Where the pointer last was: a row picks itself only when it moved there.
  const pointer = useRef({ x: -1, y: -1 })
  const restore = useRef<HTMLElement | null>(null)

  // Mounted while it's on screen or fading out; shown while it's open, which
  // is what the fade and scale transition to and from.
  const [mounted, setMounted] = useState(false)
  const [shown, setShown] = useState(false)
  const leaving = useRef(0)
  const results = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<SearchEntry[] | null>(null)
  const [active, setActive] = useState(0)

  const show = useCallback(() => {
    window.clearTimeout(leaving.current)
    restore.current = document.activeElement as HTMLElement | null
    setMounted(true)
    setQuery('')
    setActive(0)
    void getSearchIndex().then(setIndex)
  }, [])

  const close = useCallback(() => {
    setShown(false)
    // Focus goes back where it was, without scrolling there: if that was a
    // link further up the page, the page would otherwise jump to it.
    restore.current?.focus({ focusVisible: false, preventScroll: true })
    // Unmounted once the 150 ms fade out is over.
    leaving.current = window.setTimeout(() => setMounted(false), 150)
  }, [])

  // In the frame after mounting, so the closed styles are painted first and
  // the open ones transition from them.
  useEffect(() => {
    if (!mounted) return
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => setShown(true)),
    )
    return () => cancelAnimationFrame(frame)
  }, [mounted])

  // The results' own height, up to the area's limit, for the area to ease
  // to. Capped here, not just by max-height, or a long list would ease far
  // past the limit and the visible part of the change would be over at once.
  useLayoutEffect(() => {
    const box = results.current
    const area = box?.closest<HTMLElement>('[data-search-area]')
    if (!box || !area) return
    const measure = () =>
      setHeight(
        Math.min(
          box.offsetHeight,
          parseFloat(getComputedStyle(area).maxHeight),
        ),
      )
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [mounted])

  const groups = useMemo<Group[]>(() => {
    if (!query.trim()) return []
    const pages = filterRows(PAGES, query)
      .slice(0, MAX_PAGES)
      .map((item): Row => ({ sort: 'page', item }))
    const hits = index ? searchAll(index, query) : []
    const byKind = (kind: SearchEntry['kind']): Row[] =>
      hits
        .filter((hit) => hit.kind === kind)
        .map((hit) => ({ sort: 'hit', hit }))
    return [
      { label: t('Pages'), rows: pages },
      { label: t(KIND_LABEL.manual), rows: byKind('manual') },
      { label: t(KIND_LABEL.news), rows: byKind('news') },
      { label: t('Themes'), rows: byKind('theme') },
    ].filter((group) => group.rows.length > 0)
  }, [query, index])

  const rows = useMemo(() => groups.flatMap((group) => group.rows), [groups])

  useEffect(() => setActive(0), [query])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (mounted) return
      if (typing(event.target as HTMLElement)) return
      const command = (event.metaKey || event.ctrlKey) && event.key === 'k'
      // Cmd-K belongs to search everywhere. A bare slash belongs to the page
      // when the page has a field of its own - on the plugin directory it
      // means "filter this list".
      const slash =
        event.key === '/' &&
        !document.querySelector('main input[type="search"]')
      if (command || slash) {
        event.preventDefault()
        show()
      }
    }
    const onRequest = () => show()
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, onRequest)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, onRequest)
    }
  }, [mounted, show])

  // Focus lands in the field, the dialog's only tab stop.
  useEffect(() => {
    if (mounted) input.current?.focus({ preventScroll: true })
  }, [mounted])

  const viewport = () =>
    list.current?.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    )

  // New results start from the top.
  useEffect(() => {
    const box = viewport()
    if (box) box.scrollTop = 0
  }, [query])

  // The arrows move a selection, not focus, so keep the selected row in view
  // by moving the list exactly as far as it's out of it, and nothing else.
  // Only on the arrows: new results can still be easing to their height, and
  // measured then, the first row would look out of view.
  useEffect(() => {
    const box = viewport()
    const row = box?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!box || !row) return
    const view = box.getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    if (rect.top < view.top) box.scrollTop -= view.top - rect.top
    else if (rect.bottom > view.bottom)
      box.scrollTop += rect.bottom - view.bottom
  }, [active])

  if (!mounted) return null

  const go = (row: Row) => {
    close()
    if (row.sort === 'page') {
      const { item } = row
      if (item.href) window.location.href = item.href
      else if (item.to) void navigate({ to: item.to, hash: item.hash })
      return
    }
    const { hit } = row
    if (hit.kind === 'manual') {
      void navigate(
        hit.slug === 'index'
          ? { to: '/manual/', hash: hit.hash ?? undefined }
          : {
              to: '/manual/$slug/',
              params: { slug: hit.slug },
              hash: hit.hash ?? undefined,
            },
      )
    } else if (hit.kind === 'news') {
      void navigate({
        to: '/news/$year/$month/$slug/',
        params: { year: hit.year, month: hit.month, slug: hit.slug },
      })
    } else void navigate({ to: '/themes/' })
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      // Esc clears a query first, so a mistyped one costs one key.
      if (query) setQuery('')
      else close()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (rows.length === 0) return
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((at) => Math.min(rows.length - 1, Math.max(0, at + step)))
    } else if (event.key === 'Enter') {
      // active can outrun the list between a keystroke and a re-render.
      const row = rows[active] as Row | undefined
      if (!row) return
      event.preventDefault()
      go(row)
    }
  }

  const searched = query.trim()
  let at = -1

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Search Omarchy')}
      onKeyDown={onKeyDown}
      data-open={shown ? '' : undefined}
      // The overlay and the panel open and close as one: the same duration
      // and curve, 200 ms in and 150 ms out, and still for reduced motion.
      className={`group/search fixed inset-0 z-(--z-modal) flex items-center justify-center px-4 ${
        shown ? '' : 'pointer-events-none'
      }`}
    >
      <div
        aria-hidden="true"
        onClick={close}
        // The theme picker dims the page the same way.
        className="absolute inset-0 bg-bg/60 opacity-0 transition-opacity duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] group-data-open/search:opacity-100 group-data-open/search:duration-200 supports-backdrop-filter:backdrop-blur-xs motion-reduce:transition-none"
      />

      <div className="relative flex w-full max-w-xl scale-[0.97] flex-col border border-border-strong bg-surface opacity-0 shadow-2xl transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform group-data-open/search:scale-100 group-data-open/search:opacity-100 group-data-open/search:duration-200 motion-reduce:transition-none">
        <label className="flex h-14 shrink-0 items-center gap-3 px-4">
          <SearchIcon className="size-4 shrink-0 text-text-muted" />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search Omarchy')}
            aria-label={t('Search Omarchy')}
            aria-controls="search-results"
            aria-activedescendant={
              rows.length ? `search-row-${active}` : undefined
            }
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none pointer-coarse:text-base placeholder:text-text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="button"
            onClick={close}
            className="shrink-0 border border-border-subtle px-1.5 py-0.5 font-mono text-[11px] text-text-muted transition-colors duration-150 ease-out hover:text-text"
          >
            esc
          </button>
        </label>

        <div className="sr-only" aria-live="polite">
          {searched && index
            ? rows.length === 0
              ? t('Nothing matches')
              : `${rows.length} ${rows.length === 1 ? 'result' : 'results'}`
            : ''}
        </div>

        {/* Eases to the results' height as they change: 150 ms, so it
            never trails the typing, and only this box, whose height the
            dialog's layout is all that depends on. */}
        <div
          data-search-area
          style={{ height }}
          className="max-h-[min(30rem,62vh)] overflow-hidden transition-[height] duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
        >
          {/* Scrolls the way the language menu does: when the results run
              past the box, they stop where the thin bar starts, so the bar
              sits beside them and never over a row, and the bar shows for
              as long as there's more to scroll. Soft edges, as the manual's
              sidebar has. */}
          <div ref={list} className="h-full">
            <ScrollArea
              scrollFade
              className="[&>[data-slot=scroll-area-scrollbar]]:opacity-100"
            >
              <div
                ref={results}
                id="search-results"
                role="listbox"
                aria-label={t('Search results')}
                className="[[data-has-overflow-y]_&]:me-1.5"
              >
                {searched ? (
                  <div className="border-t border-border-subtle pt-1">
                    {rows.length === 0 ? (
                      <p className="px-4 py-6 text-sm text-text-muted">
                        {index ? (
                          <>
                            {t('Nothing matches')}{' '}
                            <span className="text-text-secondary">
                              “{searched}”
                            </span>
                          </>
                        ) : (
                          '…'
                        )}
                      </p>
                    ) : (
                      groups.map((group) => (
                        <div
                          key={group.label}
                          role="group"
                          aria-label={group.label}
                        >
                          <div className="px-4 pt-3 pb-1 font-mono text-[11px] tracking-wide text-text-muted uppercase">
                            {group.label}
                          </div>
                          {group.rows.map((row) => {
                            at += 1
                            const mine = at
                            return (
                              <div
                                key={rowKey(row, mine)}
                                id={`search-row-${mine}`}
                                role="option"
                                aria-selected={mine === active}
                                // Pressing keeps focus in the field; the click is what
                                // acts, so a finger scrolling the list opens nothing.
                                onPointerDown={(event) =>
                                  event.preventDefault()
                                }
                                onClick={() => go(row)}
                                onPointerMove={(event) => {
                                  // Arrowing scrolls the list under a still pointer,
                                  // and the row that slides under it would take the
                                  // selection back.
                                  if (
                                    event.clientX === pointer.current.x &&
                                    event.clientY === pointer.current.y
                                  )
                                    return
                                  pointer.current = {
                                    x: event.clientX,
                                    y: event.clientY,
                                  }
                                  setActive(mine)
                                }}
                                className={`cursor-pointer px-4 py-2 ${
                                  // The page's text at 8%: surface-2 collapses onto
                                  // surface in several themes.
                                  mine === active
                                    ? 'bg-[color-mix(in_srgb,var(--color-text)_8%,transparent)]'
                                    : ''
                                }`}
                              >
                                {row.sort === 'page' ? (
                                  <PageRow item={row.item} query={searched} />
                                ) : (
                                  <HitRow hit={row.hit} query={searched} />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    </div>
  )
}

const rowKey = (row: Row, at: number) =>
  row.sort === 'page' ? row.item.id : `${row.hit.kind}-${row.hit.slug}-${at}`

function PageRow({ item, query }: { item: MenuItem; query: string }) {
  const parent = menuParent(item)?.label
  return (
    <span className="flex items-baseline gap-3">
      <span dir="auto" className="min-w-0 truncate text-sm text-text">
        {marked(item.label, query)}
      </span>
      {parent ? (
        <span className="ms-auto shrink-0 text-xs text-text-muted">
          {parent}
        </span>
      ) : null}
    </span>
  )
}

/** A snippet keeps ~70 characters before its match; on one line that puts
 *  the match past the end, so only the last few words lead into it. */
function lead(before: string) {
  if (before.length <= 32) return before
  return `…${before.slice(-32).replace(/^\S*\s/, '')}`
}

function HitRow({ hit, query }: { hit: SearchHit; query: string }) {
  const title = hit.kind === 'manual' && hit.heading ? hit.heading : hit.title
  return (
    <span className="block min-w-0">
      <span className="flex items-baseline gap-3">
        <span className="min-w-0 truncate text-sm text-text">
          {marked(title, query)}
        </span>
        {hit.kind === 'manual' && hit.heading ? (
          <span className="ms-auto shrink-0 truncate text-xs text-text-muted">
            {hit.title}
          </span>
        ) : null}
      </span>
      {hit.snippet ? (
        <span className="mt-0.5 line-clamp-1 text-xs leading-relaxed text-text-secondary">
          {lead(hit.snippet.before)}
          <mark className="bg-transparent text-brand">{hit.snippet.match}</mark>
          {hit.snippet.after}
        </span>
      ) : null}
    </span>
  )
}
