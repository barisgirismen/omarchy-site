import { Link } from '@tanstack/react-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { t } from '@/i18n/site'
import type { chapterHeadings, getManualToc } from '@/astro/data'

type Toc = Awaited<ReturnType<typeof getManualToc>>
type Headings = ReturnType<typeof chapterHeadings>

export function chapterLink(slug: string) {
  return slug === 'index'
    ? ({ to: '/manual/' } as const)
    : ({ to: '/manual/$slug/', params: { slug } } as const)
}

const chapterPath = (slug: string) =>
  slug === 'index' ? '/manual/' : `/manual/${slug}/`

/**
 * The manual's sticky chapter list, the left column on desktop. On windows
 * wide enough for the footer to sit between the side columns (100rem), it's
 * fixed to the window instead, so it stays put to the very end of the page,
 * with the footer beside it (see styles.css). The manual
 * pages keep its island across chapter changes (transition:persist in
 * ManualFrame.astro), so the list, where it's scrolled to and its scrollbar
 * stay put, and only the current chapter changes. Rebuilt with every page,
 * the list lost its scrollbar until the new island hydrated, so the
 * scrollbar blinked on each chapter change. Its scroll position is still
 * carried across the swap, and the current chapter revealed, by
 * lib/manual-toc-scroll.ts.
 */
export function ManualToc({
  toc,
  activePath,
}: {
  toc: Toc
  activePath: string
}) {
  return (
    <nav
      aria-label="Manual chapters"
      data-manual-toc
      className="hidden w-[var(--manual-sections-w,16rem)] self-start border-r border-border-subtle lg:sticky lg:top-[calc(var(--nav-h)+2rem)] lg:block min-[100rem]:fixed min-[100rem]:left-[calc(var(--nav-split-left,2rem)-0.5rem)]"
    >
      {/* The scroll viewport needs a definite height to constrain its contents. */}
      <ScrollArea className="h-[calc(100dvh-var(--nav-h)-5rem)]" scrollFade>
        <ol className="flex flex-col pr-6">
          {toc.map((entry) => (
            <li key={entry.slug}>
              <Link
                {...chapterLink(entry.slug)}
                className="block truncate px-2 py-1.5 text-[13px] leading-snug text-text-secondary transition-colors duration-150 ease-out hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                activeProps={{
                  className: 'bg-surface-2 text-text font-medium',
                }}
                activeOptions={{ exact: true }}
                aria-current={
                  chapterPath(entry.slug) === activePath ? 'page' : undefined
                }
                title={entry.title}
              >
                {entry.title}
              </Link>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </nav>
  )
}

/**
 * The chapter column (the phone's chapter picker, then the chapter) and,
 * beside it on wide screens, the chapter's own sections.
 */
export function ManualContent({
  toc,
  headings,
  children,
}: {
  toc: Toc
  headings: Headings
  children: ReactNode
}) {
  return (
    <>
      {/* The side columns can be fixed, out of the grid, so the chapter
          keeps its own column by name. */}
      <div className="min-w-0 lg:col-start-2 lg:mx-auto lg:w-full lg:max-w-(--measure)">
        {/* Mobile chapter picker */}
        <details className="mb-8 border border-border-subtle lg:hidden">
          <summary className="cursor-pointer px-4 py-2.5 font-mono text-[13px] text-text-secondary select-none">
            Chapters
          </summary>
          <ol className="scroll-accent max-h-80 overflow-y-auto border-t border-border-subtle p-2">
            {toc.map((entry) => (
              <li key={entry.slug}>
                <Link
                  {...chapterLink(entry.slug)}
                  className="block px-2 py-1.5 text-[13px] text-text-secondary"
                  activeProps={{ className: 'text-text font-medium' }}
                  activeOptions={{ exact: true }}
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ol>
        </details>

        {children}
      </div>
      <OnThisPage headings={headings} />
    </>
  )
}

/**
 * The chapter's sections, the right column on wide screens. The section
 * you're reading is marked, by a line that slides to it: the last heading
 * that has reached its scroll-margin line below the bar, or the last one
 * once the page can't scroll further. Chapters with fewer than two sections
 * leave the column empty, so the chapter stays centred. Fixed to the window
 * from 100rem, like the chapter list.
 */
function OnThisPage({ headings }: { headings: Headings }) {
  const [active, setActive] = useState<string | null>(null)
  const list = useRef<HTMLOListElement>(null)
  // A clicked section stays marked while the page smooth-scrolls to it,
  // rather than the mark running through every section on the way, and
  // after, even when the page can't scroll it all the way up.
  const pinned = useRef(false)
  const settleList = useRef(0)
  const marker = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const targets = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((el): el is HTMLElement => el !== null)
    if (targets.length < 2) return
    const line = parseFloat(getComputedStyle(targets[0]).scrollMarginTop) + 4
    let frame = 0
    let settle = 0
    const update = () => {
      frame = 0
      if (pinned.current) {
        clearTimeout(settle)
        settle = window.setTimeout(() => (pinned.current = false), 150)
        return
      }
      const root = document.documentElement
      if (root.scrollTop + innerHeight >= root.scrollHeight - 2) {
        setActive(targets[targets.length - 1].id)
        return
      }
      let current: string | null = null
      for (const el of targets) {
        if (el.getBoundingClientRect().top > line) break
        current = el.id
      }
      setActive(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    }
  }, [headings])

  // One marker slides to the section you're on, rather than each row's own
  // edge switching on and off, so the eye can follow where it went. It's
  // placed without moving the first time, so it doesn't sweep in when the
  // page opens; transform only (a 1 px line scaled to the row's height).
  useLayoutEffect(() => {
    const line = marker.current
    const item = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (!line) return
    if (!item) {
      line.style.opacity = '0'
      return
    }
    line.style.transform = `translateY(${item.offsetTop}px) scaleY(${item.offsetHeight})`
    line.style.opacity = '1'
    if (!line.dataset.placed)
      requestAnimationFrame(() => (line.dataset.placed = ''))
  }, [active])

  // Keep the marked section in view when the list is taller than the window.
  // Only the list scrolls: scrollIntoView would also nudge the page, and cut
  // short a smooth scroll to a clicked section.
  useEffect(() => {
    const item = list.current?.querySelector<HTMLElement>('[aria-current]')
    const viewport = item?.closest<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    )
    if (!item || !viewport) return
    // A row's margin keeps the item clear of the list's faded edges.
    const margin = item.offsetHeight
    const top = item.getBoundingClientRect().top
    const bottom = top + item.offsetHeight
    const box = viewport.getBoundingClientRect()
    const by =
      top - margin < box.top
        ? top - margin - box.top
        : bottom + margin > box.bottom
          ? bottom + margin - box.bottom
          : 0
    if (!by) return
    const nav = viewport.closest<HTMLElement>('[data-manual-sections]')
    nav?.setAttribute('data-settling', '')
    viewport.scrollTop += by
    clearTimeout(settleList.current)
    settleList.current = window.setTimeout(
      () => nav?.removeAttribute('data-settling'),
      900,
    )
  }, [active])

  if (headings.length < 2) return null

  return (
    <nav
      aria-labelledby="on-this-page"
      data-manual-sections
      className="sticky top-[calc(var(--nav-h)+2rem)] hidden w-[var(--manual-sections-w,16rem)] self-start justify-self-end xl:block min-[100rem]:fixed min-[100rem]:right-[var(--nav-split-right,1.5rem)]"
    >
      <p
        id="on-this-page"
        className="mb-2 py-1.5 pl-3 font-mono text-[13px] leading-snug text-text-muted"
      >
        {t('On this page')}
      </p>
      <ScrollArea className="h-[calc(100dvh-var(--nav-h)-7.5rem)]" scrollFade>
        <ol ref={list} className="relative border-l border-border-subtle">
          <span
            ref={marker}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 -left-px h-px w-px origin-top bg-text opacity-0 data-placed:transition-transform data-placed:duration-[220ms] data-placed:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
          />
          {headings.map((heading) => (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                aria-current={heading.id === active ? 'location' : undefined}
                onClick={() => {
                  pinned.current = true
                  setActive(heading.id)
                }}
                className={`block py-1.5 pr-2 text-[13px] leading-snug transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                  heading.level === 3 ? 'pl-6' : 'pl-3'
                } ${
                  heading.id === active
                    ? 'text-text'
                    : 'text-text-secondary hover:text-text'
                }`}
              >
                {heading.text}
              </a>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </nav>
  )
}
