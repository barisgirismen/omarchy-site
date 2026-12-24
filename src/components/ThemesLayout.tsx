import type { MouseEvent, ReactNode } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { dividedClass } from '@/components/DirectoryToolbar'
import {
  PhoneSectionNav,
  phoneLinkActiveClass,
  phoneLinkClass,
  sideLinkActiveClass,
  sideLinkClass,
  sideListClass,
} from '@/components/ManualLayout'
import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { cn } from '@/lib/utils'
import { COLLECTIONS, directoryHref } from '@/lib/theme-directory'
import { FiltersColumn } from '@/components/FiltersColumn'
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
    white: t('White'),
    gray: t('Gray'),
    black: t('Black'),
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
  /** The collection on show, or the publishing page. A theme's own page
   *  marks All themes, the collection it's always in, as the section it's
   *  in rather than the page (`within`), as a plugin's page marks its
   *  category. */
  active: Collection | 'publish' | null
  within?: boolean
  counts: Record<Collection, number>
  /** On the directory, picks a collection in place instead of loading it. */
  onPick?: (collection: Collection) => void
}

/** A collection's link, answered in place on the directory. On a phone
 *  it also folds the list back up. */
const pickInPlace = (onPick: NavProps['onPick'], collection: Collection) =>
  onPick
    ? (event: MouseEvent<HTMLAnchorElement>) => {
        if (!plainClick(event)) return
        event.preventDefault()
        event.currentTarget.closest('details')?.removeAttribute('open')
        onPick(collection)
      }
    : undefined

/** The collections, each with its count. The one on show takes the
 *  active color in place of the base one. */
export function CollectionLinks({
  active,
  within = false,
  counts,
  onPick,
}: NavProps) {
  return (
    <ol>
      {COLLECTIONS.map((collection) => {
        const on = collection === active
        return (
          <li key={collection}>
            <a
              href={directoryHref({ collection })}
              aria-current={on && !within ? 'page' : undefined}
              onClick={pickInPlace(onPick, collection)}
              className={cn(
                sideLinkClass,
                'flex items-baseline justify-between gap-3',
                on && sideLinkActiveClass,
              )}
            >
              <span className="truncate">{collectionTitle(collection)}</span>
              <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
                {number(counts[collection])}
              </span>
            </a>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * The left column, set the way the manual lists its chapters, and in its
 * place in the grid (data-manual-toc fixes it beside the footer on wide
 * windows, see styles.css): the collections, how to publish a theme, then
 * on the directory what refines them (children).
 */
export function ThemesNav({
  children,
  rightColumn = true,
  ...props
}: NavProps & {
  children?: ReactNode
  /** Draw the children in the right column too, from the sides breakpoint
   *  up, as a directory's filters are. A page with a right column of its
   *  own (a theme's) passes false: there they're only for windows too
   *  narrow for it. */
  rightColumn?: boolean
}) {
  const publishing = props.active === 'publish'
  return (
    <>
      <aside
        aria-label={t('Themes')}
        data-manual-toc
        // The manual's list scroller marks it data-settling for a moment
        // after a page swap (lib/manual-toc-scroll.ts), before this hydrates.
        suppressHydrationWarning
        className={sideListClass}
      >
        <ScrollArea
          className="h-auto max-h-[calc(100dvh-var(--nav-h)-5rem-var(--player-foot,0px))] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-5rem-var(--player-foot,0px))]"
          scrollFade
        >
          <div className="pr-[calc(var(--nav-split-inset,2rem)-0.5rem)]">
            <nav aria-label={t('Theme collections')}>
              <CollectionLinks {...props} />
            </nav>
            <div className={dividedClass}>
              <a
                href={PUBLISH_PATH}
                aria-current={publishing ? 'page' : undefined}
                className={cn(sideLinkClass, publishing && sideLinkActiveClass)}
              >
                {t('Publish a theme')}
              </a>
            </div>
            {children ? (
              <div className={cn(dividedClass, 'pb-3 sides:hidden')}>
                {children}
              </div>
            ) : null}
          </div>
        </ScrollArea>
      </aside>
      {children && rightColumn ? (
        <FiltersColumn>{children}</FiltersColumn>
      ) : null}
    </>
  )
}

/** The collections on a phone or tablet: the manual's own folded
 *  chapter list (PhoneSectionNav), under the one on show. */
export function ThemesNavPhone({
  active,
  within = false,
  counts,
  onPick,
}: NavProps) {
  return (
    <PhoneSectionNav
      label={
        active === 'publish'
          ? t('Publish a theme')
          : active
            ? collectionTitle(active)
            : t('Themes')
      }
    >
      {COLLECTIONS.map((collection) => (
        <li key={collection}>
          <a
            href={directoryHref({ collection })}
            aria-current={collection === active && !within ? 'page' : undefined}
            onClick={pickInPlace(onPick, collection)}
            className={cn(
              phoneLinkClass,
              'flex items-baseline justify-between gap-3',
              collection === active && phoneLinkActiveClass,
            )}
          >
            {collectionTitle(collection)}
            <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
              {number(counts[collection])}
            </span>
          </a>
        </li>
      ))}
      <li className="mt-2 border-t border-border-subtle pt-2">
        <a
          href={PUBLISH_PATH}
          aria-current={active === 'publish' ? 'page' : undefined}
          className={cn(
            phoneLinkClass,
            active === 'publish' && phoneLinkActiveClass,
          )}
        >
          {t('Publish a theme')}
        </a>
      </li>
    </PhoneSectionNav>
  )
}
