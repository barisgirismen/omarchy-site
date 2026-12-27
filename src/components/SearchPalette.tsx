import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { useNavigate } from '@tanstack/react-router'
import { SearchIcon } from '@/components/icons'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { SearchEntry } from '@/lib/content'
import { getSearchIndex } from '@/lib/content'
import type { SearchHit } from '@/lib/search'
import {
  KIND_LABEL,
  OPEN_SEARCH_EVENT,
  matchRange,
  searchAll,
  searchTerms,
} from '@/lib/search'
import type { MenuItem } from '@/lib/menu'
import { everyRow, filterRows, menuParent } from '@/lib/menu'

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

/** The site's own pages: menu destinations other than languages. */
const PAGES = everyRow().filter(
  (item) => !item.locale && (item.to || item.href),
)

type Row = { sort: 'page'; item: MenuItem } | { sort: 'hit'; hit: SearchHit }
type Group = { label: string; rows: Row[] }

const MAX_PAGES = 5

/** The query's first match in `text`, split for marking. */
function marked(text: string, query: string) {
  const [first] = searchTerms(query)
  if (!first) return <>{text}</>
  const { fold, term } = first
  const folded = fold(text)
  const at = folded.indexOf(term)
  if (at < 0) return <>{text}</>
  const [start, end] = matchRange(text, folded, at, term.length, fold)
  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-transparent text-brand">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  )
}

export function SearchPalette() {
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  // Where the pointer last was: a row picks itself only when it moved there.
  const pointer = useRef({ x: -1, y: -1 })
  const popup = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [failed, setFailed] = useState(false)
  const [index, setIndex] = useState<SearchEntry[] | null>(null)
  const [active, setActive] = useState(0)

  const show = useCallback(() => {
    // Opened again as it fades out, focus is still in its own field, and
    // closing should still go back to what first opened it.
    const from = document.activeElement as HTMLElement | null
    if (!popup.current?.contains(from)) opener.current = from
    setOpen(true)
    setQuery('')
    setActive(0)
    setFailed(false)
    void getSearchIndex().then(setIndex, () => setFailed(true))
  }, [])

  // Esc clears a query first, so a mistyped one costs one key.
  const onOpenChange = (
    next: boolean,
    details: Dialog.Root.ChangeEventDetails,
  ) => {
    if (!next && details.reason === 'escape-key' && query) setQuery('')
    else setOpen(next)
  }

  // Focus goes back where it was, without scrolling there: if that was a
  // link further up the page, the page would otherwise jump to it. Opened
  // from the phone menu, that button went with the menu, so it goes to the
  // button that opens the menu. With a ring only when closed from the keys.
  const back = (type: string) => {
    const from = opener.current
    if (!from || from === document.body) return false
    const to = from.getClientRects().length
      ? from
      : document.querySelector<HTMLElement>('[data-nav-toggle]')
    if (type === 'keyboard') return to ?? false
    to?.focus({ focusVisible: false, preventScroll: true })
    return false
  }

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
      if (open || event.defaultPrevented) return
      const target = event.target as HTMLElement
      if (
        target.closest?.('[role="dialog"]') &&
        !popup.current?.contains(target)
      )
        return
      const command = (event.metaKey || event.ctrlKey) && event.key === 'k'
      // The field keeps focus while search fades out, so Cmd-K can open it
      // again from there.
      if (typing(target) && !(command && popup.current?.contains(target)))
        return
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
  }, [open, show])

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

  const go = (row: Row) => {
    setOpen(false)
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
    } else void navigate({ to: '/themes/$slug/', params: { slug: hit.slug } })
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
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
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* The overlay and the panel open and close as one: the same
            duration and curve, 200 ms in and 150 ms out, and still for
            reduced motion. The theme picker dims the page the same way. */}
        <Dialog.Backdrop className="fixed inset-0 z-(--z-modal) bg-bg/60 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs motion-reduce:transition-none" />
        {/* Pinned near the top, so the field stays where it is as results
            come and go. On a phone it's just under the bar, and the results
            stop at 40% of the screen, rounded down to a whole px so the
            panel's edge does too: the keyboard covers the lower half and
            doesn't shrink dvh, so that keeps them all above it. On a
            desktop it's on the hero's grid: 56 whole columns wide, from a
            column line, and a whole number of rows down. */}
        <Dialog.Popup
          ref={popup}
          initialFocus={input}
          finalFocus={back}
          aria-label={t('Search Omarchy')}
          className="fixed inset-x-4 top-[calc(var(--nav-h)+0.5rem)] z-(--z-modal) mx-auto flex max-w-xl flex-col border border-border-strong bg-surface shadow-2xl outline-none transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform data-closed:pointer-events-none data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none sm:top-[max(4rem,14vh)] lg:right-auto lg:left-[round((100%_-_var(--sw))/2,var(--pxc-fit,10px))] lg:top-[round(max(4rem,14vh),var(--pxr-fit,1px))] lg:mx-0 lg:w-(--sw) lg:max-w-none lg:[--sw:calc(var(--pxc-fit,10px)*56)]"
        >
          <label className="flex h-14 shrink-0 items-center gap-3 px-4">
            <SearchIcon className="size-4 shrink-0 text-text-muted" />
            <input
              ref={input}
              onKeyDown={onKeyDown}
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
            <Dialog.Close className="shrink-0 border border-border-subtle px-1.5 py-0.5 font-mono text-[11px] text-text-muted transition-colors duration-150 ease-out hover:text-text">
              esc
            </Dialog.Close>
          </label>

          <div className="sr-only" aria-live="polite">
            {searched && index
              ? rows.length === 0
                ? t('Nothing matches')
                : `${number(rows.length)} ${rows.length === 1 ? t('result') : t('results')}`
              : ''}
          </div>

          {/* Scrolls the way the language menu does: when the results run
              past the box, they stop where the thin bar starts, so the bar
              sits beside them and never over a row, and the bar shows for
              as long as there's more to scroll. Soft edges, as the manual's
              sidebar has. With the field empty the list is gone, and the
              bar with it: the scroll area, down to no height, keeps the
              bar's last size until something scrolls again. */}
          <div ref={list}>
            <ScrollArea
              scrollFade
              overscrollContain
              className={`${searched ? '[&>[data-slot=scroll-area-scrollbar]]:opacity-100' : '[&>[data-slot=scroll-area-scrollbar]]:hidden'} [&>[data-slot=scroll-area-viewport]]:max-h-[round(down,min(30rem,40dvh),1px)] sm:[&>[data-slot=scroll-area-viewport]]:max-h-[round(down,min(30rem,62vh),1px)]`}
            >
              <div
                id="search-results"
                role="listbox"
                aria-label={t('Search results')}
                className="[[data-has-overflow-y]_&]:me-1.5"
              >
                {searched ? (
                  <div className="border-t border-border-subtle pt-1">
                    {rows.length === 0 ? (
                      <p className="px-4 py-6 text-sm text-text-muted">
                        {failed ? (
                          <span role="status">
                            {t(
                              'Search could not load. Reopen search to try again.',
                            )}
                          </span>
                        ) : index ? (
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
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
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
