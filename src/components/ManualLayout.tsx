import { ScrollArea } from '@/components/ui/scroll-area'
import { t } from '@/i18n/site'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { revealManualLink } from '@/lib/manual-toc-scroll'
import type { ChapterHeadings, getManualToc } from '@/astro/data'

export type Toc = ReturnType<typeof getManualToc>

export const chapterPath = (slug: string) =>
  slug === 'index' ? '/manual/' : `/manual/${slug}/`

/** The left column, its links and the right column. The directories have the
 *  same ones. */
export const sideListClass =
  'hidden h-[calc(100dvh-var(--nav-h)-2rem)] w-(--manual-toc) self-start border-e border-border-subtle ps-[calc(var(--manual-start)-0.5rem)] lg:sticky lg:top-[calc(var(--nav-h)+2rem)] lg:block min-[100rem]:fixed min-[100rem]:start-0'
export const sideLinkClass =
  'block truncate px-2 py-1.5 aria-[current]:bg-surface-2 aria-[current]:text-text aria-[current]:font-medium text-[13px] leading-[18px] text-text-secondary transition-colors duration-150 ease-out hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
export const sectionsClass =
  'sticky top-[calc(var(--nav-h)+2rem)] col-start-3 hidden w-(--manual-sections) self-start justify-self-end pe-(--manual-end) min-[90rem]:block min-[100rem]:fixed min-[100rem]:end-0'

export function ManualToc({
  toc,
  activeSlug,
}: {
  toc: Toc
  activeSlug: string
}) {
  return (
    <nav
      aria-label={t('Manual chapters')}
      data-manual-toc
      className={sideListClass}
    >
      <ScrollArea className="h-[calc(100dvh-var(--nav-h)-5rem)]" scrollFade>
        <ol className="flex flex-col pe-[calc(var(--manual-start)-0.5rem)]">
          {toc.map((entry) => (
            <li key={entry.slug}>
              <a
                href={chapterPath(entry.slug)}
                className={sideLinkClass}
                aria-current={entry.slug === activeSlug ? 'page' : undefined}
                onPointerEnter={({ currentTarget: link }) => {
                  link.title =
                    link.scrollWidth > link.clientWidth ? entry.title : ''
                }}
              >
                {entry.title}
              </a>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </nav>
  )
}

export function OnThisPage({
  headings,
  children,
}: {
  headings: ChapterHeadings
  /** Under the sections: a theme's details. */
  children?: ReactNode
}) {
  const [active, setActive] = useState<string | null>(null)
  const list = useRef<HTMLOListElement>(null)
  // A clicked section stays marked after the jump, even when the page can't
  // scroll it all the way up.
  const pinned = useRef<number | null>(null)

  useEffect(() => {
    const targets = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((el): el is HTMLElement => el !== null)
    if (targets.length < 2) return
    const line = () =>
      parseFloat(getComputedStyle(targets[0]).scrollMarginTop) + 4
    let frame = 0
    const update = () => {
      frame = 0
      if (pinned.current === window.scrollY) return
      pinned.current = null
      const root = document.documentElement
      if (root.scrollTop + innerHeight >= root.scrollHeight - 2) {
        setActive(targets[targets.length - 1].id)
        return
      }
      const threshold = line()
      let current: string | null = null
      for (const el of targets) {
        if (el.getBoundingClientRect().top > threshold) break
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
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    }
  }, [headings])

  useEffect(() => {
    revealManualLink(list.current?.querySelector('[aria-current]'))
  }, [active])

  return (
    <div data-manual-sections className={sectionsClass}>
      <p
        id="on-this-page"
        className="mb-2 py-1.5 ps-3 font-mono text-[13px] leading-[18px] text-text-muted"
      >
        {t('On this page')}
      </p>
      {/* No taller than the list, or a short one slides away early at the end. */}
      <ScrollArea
        className="mb-8 h-auto max-h-(--most) [--most:calc(100dvh-var(--nav-h)-7.5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-(--most)"
        scrollFade
      >
        <nav aria-labelledby="on-this-page">
          <ol ref={list}>
            {headings.map((heading) => (
              <li key={heading.id}>
                <a
                  href={`#${heading.id}`}
                  aria-current={heading.id === active ? 'location' : undefined}
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.altKey ||
                      event.shiftKey
                    )
                      return
                    // Remember where the instant anchor jump actually landed,
                    // even when it didn't fire a scroll event.
                    requestAnimationFrame(() => {
                      pinned.current = window.scrollY
                    })
                    setActive(heading.id)
                    jumpToNextAnchor()
                  }}
                  className={`block py-1.5 pe-2 text-[13px] leading-[18px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                    heading.level === 3 ? 'ps-6' : 'ps-3'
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
        </nav>
        {children}
      </ScrollArea>
    </div>
  )
}

export function jumpToNextAnchor() {
  const root = document.documentElement
  root.style.scrollBehavior = 'auto'
  requestAnimationFrame(() => root.style.removeProperty('scroll-behavior'))
}
