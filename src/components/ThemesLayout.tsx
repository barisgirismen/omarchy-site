import type { MouseEvent } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  sideLinkActiveClass,
  sideLinkClass,
  sideListClass,
} from '@/components/ManualLayout'
import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { cn } from '@/lib/utils'
import { COLLECTIONS, directoryHref } from '@/lib/theme-directory'
import type { Collection, Hue, Mode } from '@/lib/theme-directory'

export const hueLabel = (hue: Hue) =>
  ({
    red: t('Red'),
    orange: t('Orange'),
    yellow: t('Yellow'),
    green: t('Green'),
    teal: t('Teal'),
    blue: t('Blue'),
    purple: t('Purple'),
    pink: t('Pink'),
    gray: t('Gray'),
  })[hue]

export const modeLabel = (mode: Mode) =>
  mode === 'dark' ? t('Dark') : t('Light')

export function collectionTitle(collection: Collection) {
  if (collection === 'featured') return t('Featured')
  if (collection === 'stock') return t('Ships with Omarchy')
  if (collection === 'new') return t('New this month')
  return t('All themes')
}

export const PUBLISH_PATH = '/themes/publish/'

/** A plain click, which the directory can answer in place; a click meant
 *  for a new tab or window is left to the browser. */
export const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey

type NavProps = {
  /** The collection on show, or the publishing page; none on a theme's
   *  own page. */
  active: Collection | 'publish' | null
  counts: Record<Collection, number>
  /** On the directory, picks a collection in place instead of loading it. */
  onPick?: (collection: Collection) => void
}

function NavLinks({ active, counts, onPick }: NavProps) {
  return (
    <>
      <ol>
        {COLLECTIONS.map((collection) => (
          <li key={collection}>
            <a
              href={directoryHref({ collection })}
              aria-current={collection === active ? 'page' : undefined}
              onClick={
                onPick
                  ? (event) => {
                      if (!plainClick(event)) return
                      event.preventDefault()
                      event.currentTarget
                        .closest('details')
                        ?.removeAttribute('open')
                      onPick(collection)
                    }
                  : undefined
              }
              className={cn(
                sideLinkClass,
                'flex items-baseline justify-between gap-3',
                collection === active && sideLinkActiveClass,
              )}
            >
              <span className="truncate">{collectionTitle(collection)}</span>
              <span className="shrink-0 text-xs font-normal text-text-muted tabular-nums">
                {number(counts[collection])}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <a
        href={PUBLISH_PATH}
        aria-current={active === 'publish' ? 'page' : undefined}
        className={cn(
          sideLinkClass,
          'mt-6',
          active === 'publish' && sideLinkActiveClass,
        )}
      >
        {t('Publish a theme')}
      </a>
    </>
  )
}

/**
 * The directory's collections, the left column on desktop, set the way the
 * manual lists its chapters, and in its place in the grid (data-manual-toc
 * fixes it beside the footer on wide windows, see styles.css), with how to
 * publish a theme at the bottom.
 */
export function ThemesNav(props: NavProps) {
  return (
    <nav
      aria-label={t('Theme collections')}
      data-manual-toc
      // The manual's list scroller marks it data-settling for a moment
      // after a page swap (lib/manual-toc-scroll.ts), before this hydrates.
      suppressHydrationWarning
      className={sideListClass}
    >
      <ScrollArea className="h-[calc(100dvh-var(--nav-h)-5rem)]" scrollFade>
        <div className="pr-6">
          <NavLinks {...props} />
        </div>
      </ScrollArea>
    </nav>
  )
}

/** The collections on a phone or tablet, folded the way the manual's
 *  chapters are, under the one on show. */
export function ThemesNavPhone(props: NavProps) {
  const { active } = props
  return (
    <details className="mb-8 border border-border-subtle lg:hidden">
      <summary className="cursor-pointer px-4 py-2.5 font-mono text-[13px] text-text-secondary select-none">
        {active === 'publish'
          ? t('Publish a theme')
          : active
            ? collectionTitle(active)
            : t('Themes')}
      </summary>
      <div className="border-t border-border-subtle p-2">
        <NavLinks {...props} />
      </div>
    </details>
  )
}
