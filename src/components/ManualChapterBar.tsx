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
    <div
      ref={root}
      data-manual-chapter-bar
      className="sticky top-(--nav-h) z-(--z-dropdown) -mx-4 -mt-12 mb-8 sm:-mx-6 lg:hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((was) => !was)}
        // The navbar's own surface: the page's colour at 90% over a blur.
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
        <ChevronDownIcon
          className={`size-4 shrink-0 text-text-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${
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
                    ? 'text-brand'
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
  )
}
