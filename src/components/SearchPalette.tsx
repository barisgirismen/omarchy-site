import { t } from '@/i18n/site'
import { resultCount } from '@/lib/result-count'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { useNavigate } from '@tanstack/react-router'
import { SearchIcon } from '@/components/icons'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { SearchEntry } from '@/lib/content'
import { getSearchIndex } from '@/lib/content'
import type { SearchHit } from '@/lib/search'
import {
  OPEN_SEARCH_EVENT,
  matchRange,
  searchAll,
  searchTerms,
} from '@/lib/search'
import { searchPages, type Page } from '@/lib/menu'

const typing = (el: HTMLElement | null) =>
  !!el &&
  (el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable)

type Row = { sort: 'page'; item: Page } | { sort: 'hit'; hit: SearchHit }
type Group = { label: string; rows: Row[] }

const MAX_PAGES = 5

/** The query's first match in `text`, split for marking. */
function marked(text: string, query: string) {
  const [first] = searchTerms(query)
  if (!first) return text
  const { fold, term } = first
  const folded = fold(text)
  const at = folded.indexOf(term)
  if (at < 0) return text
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
    setFailed(false)
    void getSearchIndex().then(setIndex, () => setFailed(true))
  }, [])

  // Esc clears a query first, so a mistyped one costs one key.
  const onOpenChange = (
    next: boolean,
    details: Dialog.Root.ChangeEventDetails,
  ) => {
    if (!next && details.reason === 'escape-key' && query) {
      details.cancel()
      setQuery('')
    } else setOpen(next)
  }

  // The phone menu hides its search button when it closes. Return to its toggle.
  const back = (type: string) => {
    const from = opener.current
    if (!from || from === document.body) return false
    const to = from.getClientRects().length
      ? from
      : document.querySelector<HTMLElement>('[aria-controls="site-menu"]')
    if (type === 'keyboard') return to ?? false
    to?.focus({ focusVisible: false, preventScroll: true })
    return false
  }

  const groups = useMemo<Group[]>(() => {
    if (!query.trim()) return []
    const pages = searchPages(query)
      .slice(0, MAX_PAGES)
      .map((item): Row => ({ sort: 'page', item }))
    const hits = index ? searchAll(index, query) : []
    const byKind = (kind: SearchEntry['kind']): Row[] =>
      hits
        .filter((hit) => hit.kind === kind)
        .map((hit) => ({ sort: 'hit', hit }))
    return [
      { label: t('Pages'), rows: pages },
      { label: t('Manual'), rows: byKind('manual') },
      { label: t('News'), rows: byKind('news') },
      { label: t('Themes'), rows: byKind('theme') },
    ].filter((group) => group.rows.length > 0)
  }, [query, index])

  const rows = useMemo(() => groups.flatMap((group) => group.rows), [groups])

  useEffect(() => setActive(0), [query])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        open ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229
      )
        return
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
      // Leave / to pages with their own search field.
      const slash =
        event.key === '/' &&
        !document.querySelector('main input[type="search"]')
      if (command || slash) {
        event.preventDefault()
        show()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, show)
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
    // Handing focus back here would stop the scroll to the section.
    opener.current = null
    setOpen(false)
    if (row.sort === 'page') {
      const { href } = row.item
      if (href.startsWith('/')) void navigate({ to: href })
      else window.location.href = href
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
    } else if (hit.kind === 'theme') {
      void navigate({ to: `/themes/${hit.slug}/` })
    } else {
      void navigate({
        to: '/news/$year/$month/$slug/',
        params: { year: hit.year, month: hit.month, slug: hit.slug },
      })
    }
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
      const row = rows[active]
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
        <Dialog.Backdrop className="fixed inset-0 z-(--z-modal) bg-bg/60 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs motion-reduce:transition-none" />
        {/* Keep the field still as results change and leave room for the phone
            keyboard. On a desktop it's 56 cells of the hero's grid wide. */}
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
              role="combobox"
              aria-expanded={!!searched}
              aria-autocomplete="list"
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
          </label>

          <div className="sr-only" aria-live="polite">
            {searched && index
              ? rows.length === 0
                ? t('Nothing matches')
                : resultCount(rows.length)
              : ''}
          </div>

          <div id="search-results-panel" ref={list}>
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
                          t('Reading…')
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
  row.sort === 'page' ? row.item.href : `${row.hit.kind}-${row.hit.slug}-${at}`

function PageRow({ item, query }: { item: Page; query: string }) {
  const parent = item.section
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
