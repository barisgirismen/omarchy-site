import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDownIcon } from '@/components/icons'
import { chapterLink } from '@/components/ManualLayout'
import { t } from '@/i18n/site'
import type { getManualToc } from '@/astro/data'

type Toc = Awaited<ReturnType<typeof getManualToc>>

const chapterPath = (slug: string) =>
  slug === 'index' ? '/manual/' : `/manual/${slug}/`

const bare = (path: string) => path.replace(/\/+$/, '')

/** A chapter's number, the way the bar counts them (07 of 51). */
const numbered = (index: number) => String(index + 1).padStart(2, '0')

/**
 * The manual's chapters on a phone: a bar that stays under the navbar as
 * a second row of it (its height, its surface, the window's full width),
 * naming the chapter you're in. Tapped, the chapters drop down over the
 * page, opened on the current one, and close on a pick, a tap outside or
 * Escape. The bar's own content never changes as it opens, so nothing in
 * it moves. The chapters are numbered, and the one you're in is marked by
 * its number and name in the brand colour, as a manual's contents would.
 * It reads the chapter from the page's own location, on the server too.
 *
 * Scrolling down a chapter slides it up under the navbar with the scroll,
 * and scrolling up brings it back the same way, the way a phone browser's
 * own bars do. It stays out while its list is open, and while it holds
 * the keyboard's focus.
 */
export function ManualChapterBar({ toc }: { toc: Toc }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const id = useId()
  const at = toc.findIndex(
    (entry) => bare(chapterPath(entry.slug)) === bare(pathname),
  )
  const current = at >= 0 ? toc[at] : null

  // A new chapter closes the list.
  useEffect(() => setOpen(false), [pathname])

  // Bring the bar fully out: set by the scroll effect below.
  const reveal = useRef<() => void>(() => {})
  /** The box the bar sticks inside; see the effect below. */
  const track = useRef<HTMLDivElement>(null)

  // Scrolling down a chapter, the bar goes up under the navbar with the
  // page, and scrolling up brings it back down with the page, the way a
  // phone browser's own bars do. The browser does all of the moving, in
  // the same frame as the scroll: anything moved from the scroll event runs
  // behind the page on a phone, where scrolling is off the main thread.
  //
  // A sticky bar can't leave the box it sticks in, so the box's end pushes
  // it up the way a list's next section pushes the last one's header off.
  // Normally that box is the chapter's whole column (the track is
  // display: contents), and the bar stays under the navbar to the end.
  // Scrolling down, the track becomes a box of its own that ends right
  // under the bar where it is, so the page takes the bar up from there.
  // Scrolling back up from further down than it is, the box is moved to
  // end where the bar sits just above the window's edge, under the navbar:
  // it comes in with the page, and its own sticky top stops it at the
  // navbar. Both are measured from the top of the window only - not its
  // bottom, which Safari moves while its toolbar slides in and out - so
  // nothing but the scroll moves it. The track takes its height back from
  // its bottom margin, so nothing below it moves.
  //
  // The scroll event only resizes the box, when the direction turns, from
  // cached numbers, so it costs no layout, and the scroll is clamped to the
  // page, so the bounce past either end on iOS isn't taken for a turn.
  useEffect(() => {
    const bar = root.current
    const box = track.current
    // The track comes first in its column, so the column's top is the
    // bar's own place in the page.
    const column = box?.parentElement
    if (!bar || !box || !column) return
    /** Where the bar's top is held in the page; null when stuck. */
    let held: number | null = null
    let home = 0
    let navH = 0
    let height = 0
    let gap = 0
    const measure = () => {
      home = column.getBoundingClientRect().top + window.scrollY
      navH = parseFloat(getComputedStyle(bar).top) || 0
      height = bar.offsetHeight
      gap = parseFloat(getComputedStyle(bar).marginBottom) || 0
    }
    const scrollY = () =>
      Math.min(
        Math.max(window.scrollY, 0),
        document.documentElement.scrollHeight - window.innerHeight,
      )

    const stick = () => {
      held = null
      box.style.display = ''
      box.style.height = ''
      box.style.marginBottom = ''
    }
    const hold = (at: number) => {
      // At or above its own place, held and stuck are the same.
      if (at <= home) return stick()
      held = at
      // A sticky box keeps its margin inside the box it sticks in too, so
      // the box ends the gap under the bar below it.
      const tall = at + height + gap - home
      box.style.display = 'block'
      box.style.height = `${tall}px`
      box.style.marginBottom = `${height + gap - tall}px`
    }

    let last = scrollY()
    const onScroll = () => {
      const y = scrollY()
      const moved = y - last
      last = y
      // Nothing to do where the bar is hidden (desktop, beside the sidebar).
      if (!moved || !height) return
      if (bar.hasAttribute('data-open') || bar.contains(document.activeElement))
        return stick()
      if (moved > 0) {
        // Going down from under the navbar: let go of it where it is.
        if (held === null || held - y >= navH) hold(y + navH)
      } else if (held !== null && held < y + navH - height) {
        // Coming back up from further down than it is: wait just above
        // the window's edge, under the navbar.
        hold(y + navH - height)
      }
    }
    // The page grows as images and fonts land; a held bar keeps its place
    // in the page through that.
    const onResize = () => {
      const at = held
      stick()
      measure()
      if (at !== null) hold(at)
    }

    const show = () => stick()
    reveal.current = show
    measure()
    // A new chapter starts with the bar out.
    stick()
    const sizes = new ResizeObserver(onResize)
    sizes.observe(column)
    bar.addEventListener('focusin', show)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      sizes.disconnect()
      bar.removeEventListener('focusin', show)
      window.removeEventListener('scroll', onScroll)
      stick()
    }
  }, [pathname])

  useEffect(() => {
    if (!open) return
    // Opened on the current chapter, a row clear of the top.
    const item = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (item && list.current)
      list.current.scrollTop = item.offsetTop - item.offsetHeight
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      root.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={track} className="pointer-events-none contents">
      <div
        ref={root}
        data-manual-chapter-bar
        data-open={open ? '' : undefined}
        // One below the navbar, so it goes under the navbar rather than over it.
        className="pointer-events-auto sticky top-(--nav-h) z-[calc(var(--z-nav)-1)] -mx-4 mb-8 sm:-mx-6 lg:hidden"
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            reveal.current()
            setOpen((was) => !was)
          }}
          // The navbar's own surface: the page's colour at 90% over a blur.
          // Only a line under it: the navbar already draws the one above.
          className="flex h-14 w-full items-center gap-3 border-b border-border-subtle bg-[color-mix(in_srgb,var(--color-bg)_90%,transparent)] px-4 text-start backdrop-blur-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6"
        >
          <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-text">
            {current?.title ?? t('Chapters')}
          </span>
          {current ? (
            <span className="shrink-0 font-mono text-[11px] text-text-muted tabular-nums">
              {numbered(at)}/{toc.length}
            </span>
          ) : null}
          {/* Centred under the navbar's menu bars, whose centre sits 9px in
              from the content edge (#75); the chevron's 16px box ends 1px
              short of the edge to put its centre there too. */}
          <ChevronDownIcon
            className={`mr-px size-4 shrink-0 text-text-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        <nav
          id={id}
          aria-label={t('Manual chapters')}
          hidden={!open}
          className="absolute inset-x-0 top-full border-b border-border-subtle bg-bg shadow-xl"
        >
          <ol
            ref={list}
            className="scroll-accent max-h-[min(60dvh,28rem)] overflow-y-auto overscroll-contain py-2"
          >
            {toc.map((entry, index) => (
              <li key={entry.slug}>
                <Link
                  {...chapterLink(entry.slug)}
                  aria-current={index === at ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-11 items-baseline gap-4 px-4 py-3 font-mono text-[13px] leading-snug sm:px-6 ${
                    index === at
                      ? 'text-text underline decoration-brand decoration-2 underline-offset-[0.45em]'
                      : 'text-text-secondary active:text-text'
                  }`}
                >
                  <span
                    className={`w-5 shrink-0 tabular-nums ${index === at ? '' : 'text-text-muted'}`}
                  >
                    {numbered(index)}
                  </span>
                  {entry.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </div>
  )
}
