import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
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

/** The left column's place in the grid, and its links; the theme
 *  directory lists its collections the same way (ThemesLayout.tsx). It
 *  starts half a rem before the logo (its links' own padding) and ends at
 *  --manual-toc-w past the page's padding, under the end of Themes' s
 *  (styles.css). Its rows, like the right column's below, are 18px of
 *  leading in py-1.5, a whole 30px, so each starts on a whole pixel
 *  (leading-snug's 17.875px wouldn't). */
/** The left column. However short its list, it's as tall as the window under
 *  the navbar, less the page's 2rem at each end, and its divider runs on over
 *  the lower 2rem: down to the window's edge, or to the footer once that's in
 *  view. */
export const sideListClass =
  'side-list hidden w-[calc(var(--manual-toc-w,16rem)+var(--nav-split-right,1.5rem)+0.5rem-var(--nav-split-left,2rem))] self-start border-r border-transparent after:absolute after:top-0 after:-right-px after:-bottom-8 after:w-px after:bg-border-subtle lg:sticky lg:h-[calc(100dvh-var(--nav-h)-4rem)] lg:top-[calc(var(--nav-h)+2rem)] lg:ml-[calc(var(--nav-split-left,2rem)-0.5rem-var(--nav-split-right,1.5rem))] lg:block pinned:fixed pinned:left-[calc(var(--nav-split-left,2rem)-0.5rem)] pinned:ml-0'
export const sideLinkClass =
  'block truncate px-2 py-1.5 text-[13px] leading-[18px] text-text-secondary transition-colors duration-150 ease-out hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
export const sideLinkActiveClass = 'bg-surface-2 text-text font-medium'
/** The right column's place in the grid. */
export const sectionsClass =
  'sticky top-[calc(var(--nav-h)+2rem)] hidden w-[var(--manual-sections-w,16rem)] self-start justify-self-end sides:block pinned:fixed pinned:right-[var(--nav-split-right,1.5rem)]'
/** The chapter column, between the two. */
export const centerClass =
  'side-center min-w-0 lg:col-start-2 lg:mx-auto lg:w-full lg:max-w-(--measure)'

/**
 * The manual's sticky chapter list, the left column on desktop. On windows
 * wide enough for the footer to sit between the side columns (the pinned
 * variant, styles.css), it's fixed to the window instead, so it stays put to the very end of the page,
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
    <nav aria-label="Manual chapters" data-manual-toc className={sideListClass}>
      {/* The scroll viewport needs a definite height to constrain its contents. */}
      <ScrollArea
        className="h-auto max-h-[calc(100dvh-var(--nav-h)-5rem-var(--player-foot,0px))] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-5rem-var(--player-foot,0px))]"
        scrollFade
      >
        {/* With the bar split, as far from the column's rule as the column
            is from the window's left edge, so a marked item sits evenly
            between the two; narrower, the page's usual 1.5rem. */}
        <ol className="flex flex-col pr-[calc(var(--nav-split-inset,2rem)-0.5rem)]">
          {toc.map((entry) => (
            <li key={entry.slug}>
              <Link
                {...chapterLink(entry.slug)}
                className={sideLinkClass}
                activeProps={{ className: sideLinkActiveClass }}
                activeOptions={{ exact: true }}
                aria-current={
                  chapterPath(entry.slug) === activePath ? 'page' : undefined
                }
                // The full title as a tooltip only when the column cuts it
                // short; on a title that shows whole it just repeats it.
                onPointerEnter={(event) => {
                  const link = event.currentTarget
                  link.title =
                    link.scrollWidth > link.clientWidth ? entry.title : ''
                }}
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

export const phoneLinkClass =
  'block px-2 py-1.5 text-[13px] text-text-secondary'
export const phoneLinkActiveClass = 'text-text font-medium'

/**
 * The left column on a phone or tablet: folded up above the page, under a
 * label, and open to a short scrolling list. The manual's chapters, and
 * the theme directory's collections (ThemesLayout.tsx), so both change
 * together. Its children are the list's items.
 */
export function PhoneSectionNav({
  label,
  children,
}: {
  label: ReactNode
  children: ReactNode
}) {
  return (
    <details className="mb-8 border border-border-subtle lg:hidden">
      <summary className="cursor-pointer px-4 py-2.5 font-mono text-[13px] text-text-secondary select-none">
        {label}
      </summary>
      <ol className="scroll-accent max-h-80 overflow-y-auto border-t border-border-subtle p-2">
        {children}
      </ol>
    </details>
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
      <div className={centerClass}>
        <PhoneSectionNav label="Chapters">
          {toc.map((entry) => (
            <li key={entry.slug}>
              <Link
                {...chapterLink(entry.slug)}
                className={phoneLinkClass}
                activeProps={{ className: phoneLinkActiveClass }}
                activeOptions={{ exact: true }}
              >
                {entry.title}
              </Link>
            </li>
          ))}
        </PhoneSectionNav>

        {children}
      </div>
      <OnThisPage headings={headings} />
    </>
  )
}

/**
 * The chapter's sections, the right column on wide screens. The section
 * you're reading is set in a heavier weight: the last heading that has
 * reached its scroll-margin line below the bar, or the last one once the
 * page can't scroll further. Clicking a section jumps straight to it, its
 * title level with the side columns' first lines. Chapters with fewer than
 * two sections leave the column empty, so the chapter stays centred. Fixed
 * to the window when pinned, like the chapter list. A plugin's or theme's
 * page puts its facts under the sections (children), and the column then
 * scrolls as a whole, as the left one does.
 */
export function OnThisPage({
  headings,
  children,
}: {
  headings: Headings
  children?: ReactNode
}) {
  const [active, setActive] = useState<string | null>(null)
  const list = useRef<HTMLOListElement>(null)
  // A clicked section stays marked after the jump, even when the page can't
  // scroll it all the way up.
  const pinned = useRef(false)
  const settleList = useRef(0)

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

  // Keep the marked section in view when the list is taller than the window.
  // Only the list scrolls: scrollIntoView would also nudge the page.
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

  const listed = headings.length >= 2
  if (!listed && !children) return null

  const label = (
    <p
      id="on-this-page"
      className="mb-2 py-1.5 pl-3 font-mono text-[13px] leading-[18px] text-text-muted"
    >
      {t('On this page')}
    </p>
  )
  const sections = listed ? (
    <ol ref={list}>
      {headings.map((heading) => (
        <li key={heading.id}>
          <a
            href={`#${heading.id}`}
            aria-current={heading.id === active ? 'location' : undefined}
            onClick={() => {
              pinned.current = true
              setActive(heading.id)
              jumpToNextAnchor()
            }}
            className={`block py-1.5 pr-2 text-[13px] leading-[18px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
              heading.level === 3 ? 'pl-6' : 'pl-3'
            } ${
              heading.id === active
                ? 'text-text'
                : 'text-text-secondary hover:text-text'
            }`}
          >
            {/* A bold copy, hidden, holds the row's width and wrapping,
                so the title doesn't reflow as it gets heavier. */}
            <span className="grid">
              <span
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 font-medium"
              >
                {heading.text}
              </span>
              <span
                className={`col-start-1 row-start-1 ${heading.id === active ? 'font-medium' : ''}`}
              >
                {heading.text}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ol>
  ) : null

  if (children)
    return (
      <aside data-manual-sections className={sectionsClass}>
        <ScrollArea
          className="h-auto max-h-[calc(100dvh-var(--nav-h)-5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-5rem)]"
          scrollFade
        >
          {listed ? (
            <nav aria-labelledby="on-this-page">
              {label}
              {sections}
            </nav>
          ) : null}
          {/* Spaced from the sections here, not by the facts themselves: an
              Astro page's children arrive wrapped (astro-slot), where the
              first group can't tell it follows the sections. */}
          <div className={listed ? 'mt-8' : undefined}>{children}</div>
        </ScrollArea>
      </aside>
    )

  return (
    <nav
      aria-labelledby="on-this-page"
      data-manual-sections
      className={sectionsClass}
    >
      {label}
      <ScrollArea
        className="h-auto max-h-[calc(100dvh-var(--nav-h)-7.5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-7.5rem)]"
        scrollFade
      >
        {sections}
      </ScrollArea>
    </nav>
  )
}

/**
 * The page scrolls smoothly (styles.css), which suits the hero's buttons but
 * not a table of contents: a click should land on the section. Scrolling
 * goes instant for the jump the click is about to make, then back.
 */
export function jumpToNextAnchor() {
  const root = document.documentElement
  root.style.scrollBehavior = 'auto'
  requestAnimationFrame(() => root.style.removeProperty('scroll-behavior'))
}

/**
 * A group of facts in the right column, under OnThisPage's sections: a
 * label set like "On this page", then a term and its value on each line.
 * A plugin's page and a theme's page list their details with it.
 */
export function SideFacts({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <section aria-label={label} className="mt-8 first:mt-0">
      <p className="mb-2 py-1.5 pl-3 font-mono text-[13px] leading-[18px] text-text-muted">
        {label}
      </p>
      <dl>{children}</dl>
    </section>
  )
}

export function SideFact({
  term,
  mono,
  children,
}: {
  term: ReactNode
  mono?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 pr-2 pl-3 text-[13px] leading-[18px]">
      <dt className="shrink-0 font-mono text-[12px] text-text-muted">{term}</dt>
      <dd
        className={`min-w-0 text-right break-words text-text ${mono ? 'font-mono text-[12px] tabular-nums' : ''}`}
      >
        {children}
      </dd>
    </div>
  )
}

// ------------------------------------------------- the plugin pages' headings

/**
 * A section's heading as a manual chapter renders it (data.ts folds the
 * chapter's own "#" links into it): the title is a link to the section,
 * with a "#" that shows on hover. It takes the manual's styles inside a
 * .prose block. The plugin pages set their sections with it.
 */
export function ManualHeading({
  id,
  level = 2,
  children,
}: {
  id: string
  level?: 2 | 3
  children: ReactNode
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  return (
    <Heading id={id}>
      <a className="manual__heading-link" href={`#${id}`}>
        {children}
        <span className="manual__hash" aria-hidden="true">
          #
        </span>
      </a>
    </Heading>
  )
}
