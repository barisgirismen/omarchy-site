import { Children } from 'react'
import type { ReactNode, SVGProps } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Select } from '@base-ui/react/select'
import { date, number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CrossIcon,
  GithubIcon,
} from '@/components/icons'
import { fieldClass } from '@/components/SearchField'
import { cn } from '@/lib/utils'

/**
 * The bar above a directory's results, shared by the plugin, theme and maker
 * directories so they read as one: the search, then the sort, the view and,
 * where the left column hides, Filters, all on one row. Narrower than md the
 * search takes the row and the others the one below. The results start right
 * under it: how many there are is said in the search field (SearchHits).
 *
 * Every control is the search field's box (fieldClass): the same height,
 * border, ground and type, 8 px apart.
 */
export function DirectoryToolbar({
  search,
  sort,
  view,
  count,
  filters,
  toolbarRef,
}: {
  /** The SearchField, which takes the rest of the row. */
  search: ReactNode
  sort: ReactNode
  view: ReactNode
  /** A DirectoryCount. */
  count: ReactNode
  /** The Filters button, shown below lg, where the left column hides. */
  filters?: ReactNode
  toolbarRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <div ref={toolbarRef} className="flex flex-wrap gap-2">
      {/* The clear button is SearchHits', so not the browser's too, and the
          field's text stops short of it. */}
      <div className="min-w-0 basis-full max-sm:[&_input]:h-11 md:flex-1 md:basis-0 [&:has([data-search-hits])_input]:pe-24 sm:[&:has([data-search-hits])_input]:pe-36 [&_input::-webkit-search-cancel-button]:hidden">
        {search}
      </div>
      <div className="flex min-w-0 flex-1 gap-2 sm:flex-none">
        {sort}
        {view}
      </div>
      {filters ? <div className="ms-auto flex lg:hidden">{filters}</div> : null}
      {count}
    </div>
  )
}

/** A control in the search field's box. */
export const directoryControlClass = cn(
  fieldClass,
  'flex shrink-0 font-mono max-sm:h-11',
)

/**
 * How many results there are, and in which group when one is picked:
 * "980 plugins · Widgets". For screen readers, announced as it changes; on
 * screen the search field says how many, and the left column which.
 */
export function DirectoryCount({
  text,
  group,
}: {
  /** The count in words, already pluralized ("980 plugins"). */
  text: string
  group?: string | null
}) {
  return (
    <p aria-live="polite" className="sr-only">
      {text}
      {group ? ` · ${group}` : null}
    </p>
  )
}

/** The search field's placeholder: how many it searches ("Search 516
 *  themes"), or just what, when there are none or they're still loading. */
export const searchPlaceholder = (total: number, text: string, none: string) =>
  total > 0 ? `${t('Search')} ${text}` : none

/** At the end of a directory's search field once there's something in it,
 *  as the placeholder is gone: how many it found, and the button to clear
 *  it. On a phone the number alone. */
export function SearchHits({
  total,
  text,
  onClear,
}: {
  total: number | null
  text: string
  onClear: () => void
}) {
  return (
    <span data-search-hits className="flex items-center gap-2.5">
      {total === null ? null : (
        <span
          aria-hidden="true"
          className="pointer-events-none font-mono text-xs text-text-muted tabular-nums"
        >
          <span className="sm:hidden">{number(total)}</span>
          <span className="max-sm:hidden">{text}</span>
        </span>
      )}
      <SearchClear onClear={onClear} />
    </span>
  )
}

/** Every order the plugins and the themes can be sorted in, which the
 *  sort control is sized by. */
const sortNames = () => [
  t('Popular'),
  t('Newest'),
  t('Recently updated'),
  t('Name'),
]

/**
 * The sort: the search field's box, as wide as its longest order, and a
 * list that opens under it in the same box: the same border, ground and
 * type, a row the control's height for each order, the one pointed at lit
 * and the one in use checked. Base UI's select, for the keys and the
 * screen reader a native one has.
 */
export function DirectorySort<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <Select.Root
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next != null) onChange(next as T)
      }}
    >
      <Select.Trigger
        aria-label={t('Sort by')}
        className={cn(
          directoryControlClass,
          'relative min-w-0 flex-1 cursor-pointer items-center ps-2.5 pe-6 text-start max-sm:text-sm max-[350px]:ps-1.5 max-[350px]:pe-5 max-[350px]:text-[13px] sm:min-w-51 sm:flex-none sm:ps-3 sm:pe-9 select-none hover:bg-surface-2 data-popup-open:bg-surface-2',
        )}
      >
        {/* Every order's name in the same cell, all but the one in use
            unseen: the control is as wide as the longest, so picking
            another never resizes it, or the search beside it. The names
            are every order either directory offers, not just this one's,
            so plugins and themes have the same control. In English it's
            204px, so with four columns of cards its left edge meets the
            edge of the card above it. */}
        <span className="grid min-w-0">
          <Select.Value className="col-start-1 row-start-1 truncate" />
          {[...new Set([...sortNames(), ...options.map((o) => o.label)])].map(
            (label) => (
              <span
                key={label}
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 hidden whitespace-nowrap sm:block"
              >
                {label}
              </span>
            ),
          )}
        </span>
        <ChevronDownIcon className="pointer-events-none absolute end-1 top-1/2 size-4 sm:end-2.5 sm:size-5 -translate-y-1/2 text-text-muted" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          alignItemWithTrigger={false}
          side="bottom"
          align="start"
          sideOffset={4}
          className="z-(--z-dropdown) outline-none"
        >
          <Select.Popup className="min-w-(--anchor-width) origin-(--transform-origin) border border-border-strong bg-bg-deep font-mono text-base text-text outline-none transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 motion-reduce:transition-none">
            <Select.List className="max-h-(--available-height) overflow-y-auto">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="flex h-11 cursor-pointer items-center gap-3 sm:h-10 ps-3 pe-3 whitespace-nowrap outline-none select-none data-highlighted:bg-surface-2"
                >
                  <Select.ItemText className="flex-1">
                    {option.label}
                  </Select.ItemText>
                  <Select.ItemIndicator className="flex size-5 items-center justify-center text-brand">
                    <CheckIcon className="size-4" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

export type DirectoryView = 'list' | 'grid'

/**
 * Before a directory's island is up, the view the head script marked on
 * <html> (markDirectoryViews): the page the server built holds both views,
 * and these show the one picked, and press its button, from the first
 * paint, where the default view used to show and then switch. Each
 * directory's default needs no mark; the other view is `data-<dir>-view`.
 */
export const pendingView = {
  plugins: {
    list: '[html[data-plugins-view=grid]_&]:hidden',
    grid: 'hidden [html[data-plugins-view=grid]_&]:grid',
    more: 'mt-2 [html[data-plugins-view=grid]_&]:mt-10',
    press: {
      list: '[html[data-plugins-view=grid]_&]:bg-transparent [html[data-plugins-view=grid]_&]:text-text-muted',
      grid: '[html[data-plugins-view=grid]_&]:bg-surface-2 [html[data-plugins-view=grid]_&]:text-text',
    },
  },
  themes: {
    list: 'hidden [html[data-themes-view=list]_&]:block',
    grid: '[html[data-themes-view=list]_&]:hidden',
    more: 'mt-10 [html[data-themes-view=list]_&]:mt-2',
    press: {
      list: '[html[data-themes-view=list]_&]:bg-surface-2 [html[data-themes-view=list]_&]:text-text',
      grid: '[html[data-themes-view=list]_&]:bg-transparent [html[data-themes-view=list]_&]:text-text-muted',
    },
  },
} as const

/** The view: list or grid, two squares in the search field's box. Until
 *  the directory is up, `pending` presses the one the head script read. */
export function DirectoryViewToggle({
  value,
  onChange,
  pending,
}: {
  value: DirectoryView
  onChange: (value: DirectoryView) => void
  pending?: Record<DirectoryView, string>
}) {
  const option = (view: DirectoryView, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={value === view}
      onClick={() => onChange(view)}
      className={cn(
        'relative flex w-11 items-center justify-center border-border-strong max-sm:border-y sm:w-10 text-text-muted hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-surface-2 aria-pressed:text-[var(--t-nav-active,var(--t-brand))]',
        pending?.[view],
      )}
    >
      {icon}
    </button>
  )
  return (
    <div
      role="group"
      aria-label={t('View')}
      className={cn(
        directoryControlClass,
        'divide-x divide-border-strong max-sm:border-y-0',
      )}
    >
      {option('list', t('List'), <ListIcon className="size-5" />)}
      {option('grid', t('Grid'), <GridIcon className="size-5" />)}
    </div>
  )
}

/**
 * A directory page's columns: the manual's three (ManualFrame.astro), so
 * its wordmark and title sit where the manual's and the news's do, in the
 * middle of the window. The middle column is wider than a chapter's
 * measure, up to 72rem, for the results. The right one stays empty, so
 * the results take the space it would have where the window is narrow
 * (.side-grid in styles.css).
 */
export const directoryFrameClass =
  'side-grid grid gap-12 lg:grid-cols-[var(--manual-toc-w,16rem)_minmax(0,1fr)] lg:gap-x-8 sides:grid-cols-[minmax(var(--manual-toc-w,16rem),1fr)_minmax(0,72rem)_minmax(var(--manual-sections-w,16rem),1fr)]'

/** Where a directory's results sit in that frame: the middle column. */
export const directoryColumnClass =
  'side-center min-w-0 [--side-center-max:72rem] lg:col-start-2'

/** The grid view's columns: three at most, fewer where a column would be
 *  narrower than 15rem, the same in both directories. */
export const directoryGridClass =
  'grid grid-cols-[repeat(auto-fill,minmax(max(15rem,calc((100%-2.5rem)/3)),1fr))] gap-5'

/** A row of the list view, a picture 63px tall and its text on up to three
 *  lines beside it: a list is for scanning, so it holds twice what the grid
 *  does in the same height. The name, then a line about it. */
export const listRowClass =
  'group relative flex items-center gap-3.5 py-3 sm:gap-5'
export const listNameClass =
  'truncate font-sans text-base leading-5 font-[550] text-text'
export const listTextClass =
  'mt-0.5 font-sans text-sm leading-[18px] text-text-secondary max-sm:line-clamp-2 sm:truncate'

/** Allow for the space above and below the glyphs when aligning the
 *  title with the 16px inset shared by both kinds of tile. */
export function tileTitleClass(onProfile: boolean) {
  return cn(
    'min-w-0 text-[17px] leading-5 font-[560] text-text',
    onProfile
      ? 'wrap-anywhere max-sm:text-sm max-sm:leading-[18px]'
      : 'truncate',
  )
}

/** Keeps a directory's view across visits, by directory. */
export function rememberedView(
  directory: string,
  fallback: DirectoryView,
): DirectoryView {
  if (typeof window === 'undefined') return fallback
  try {
    const kept = localStorage.getItem(`omarchy-directory-view:${directory}`)
    return kept === 'list' || kept === 'grid' ? kept : fallback
  } catch {
    return fallback
  }
}

export function rememberView(directory: string, view: DirectoryView) {
  try {
    localStorage.setItem(`omarchy-directory-view:${directory}`, view)
  } catch {}
}

/** The search field's clear button, once something's typed: 24px in the
 *  field, with a hit area past its edges. */
function SearchClear({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={t('Clear search')}
      className="relative flex size-6 items-center justify-center text-text-muted transition-colors duration-150 ease-out before:absolute before:-inset-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <CrossIcon className="size-4" />
    </button>
  )
}

/**
 * When nothing matches: what was asked, and a way back to the whole
 * collection, its search and filters cleared, its collection and order
 * kept.
 */
export function DirectoryEmpty({
  title,
  onReset,
}: {
  title: string
  onReset: () => void
}) {
  return (
    <div className="py-16 text-center">
      <p className="text-[15px] text-text">{title}</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-4 font-mono text-[13px] text-text underline decoration-border-strong underline-offset-3 transition-colors duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t('Reset the search and filters')}
      </button>
    </div>
  )
}

// ------------------------------------------------------------ the phone's Filters

/** The rule that sets one part of a column or the sheet apart from the
 *  one above it. */
export const dividedClass = 'mt-3 border-t border-border-subtle pt-3'

/**
 * The phone's Filters: a funnel in the search field's box, with how many
 * things narrow the list (the collection picked counts as one), that opens
 * a sheet from the bottom. The sheet holds the left column (children), and
 * a button that closes it, saying how many results it leaves (show).
 */
export function DirectoryFilters({
  open,
  onOpenChange,
  refined,
  show,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  refined: number
  show: string
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger
        className={cn(
          directoryControlClass,
          'min-w-11 items-center justify-center gap-1.5 text-text-muted transition-[border-color,scale] duration-150 ease-out hover:text-text active:scale-[0.96] sm:min-w-10',
          refined > 0 &&
            'border-text px-2.5 text-[var(--t-nav-active,var(--t-brand))]',
        )}
        title={t('Filters')}
      >
        <FilterIcon className="size-5 shrink-0" />
        <span className="sr-only">{t('Filters')}</span>
        {refined > 0 ? (
          <span className="text-sm tabular-nums">{number(refined)}</span>
        ) : null}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-(--z-modal) bg-black/40 transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-(--z-modal) flex max-h-[85dvh] flex-col border-t border-border-strong bg-bg pb-[env(safe-area-inset-bottom)] text-text transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full motion-reduce:transition-none">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-border-subtle px-4 sm:px-6">
            <Dialog.Title className="font-mono text-[13px] font-normal text-text">
              {t('Filters')}
            </Dialog.Title>
            {/* 44px, its cross lined up with the edge the title starts from. */}
            <Dialog.Close
              aria-label={t('Close')}
              className="-me-3 flex size-11 items-center justify-center text-text-secondary transition-colors duration-150 ease-out hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <CrossIcon className="size-5" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-3 sm:px-3">
            {children}
          </div>
          <div className="shrink-0 border-t border-border-subtle p-4 sm:px-6">
            <Dialog.Close className="flex h-11 w-full items-center justify-center bg-primary font-mono text-[13px] text-primary-foreground transition-[background-color,scale] duration-150 ease-out hover:bg-[color-mix(in_oklch,var(--color-primary)_85%,black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]">
              {show}
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export type SheetCollection = {
  key: string
  label: string
  count: number
  on: boolean
  /** Set apart from the ones above it by a rule. */
  divided?: boolean
  pick: () => void
}

/** The collections, in the Filters sheet: the left column's list, 44px
 *  rows picked in place, each with its count. */
export function SheetCollections({
  label,
  items,
}: {
  label: string
  items: ReadonlyArray<SheetCollection>
}) {
  return (
    <div role="group" aria-label={label}>
      <ul>
        {items.map((item) => (
          <li
            key={item.key}
            className={item.divided ? dividedClass : undefined}
          >
            <button
              type="button"
              aria-pressed={item.on}
              onClick={item.pick}
              className={cn(
                'flex min-h-11 w-full items-center gap-3 px-2 text-start text-[13px] text-text-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                item.on && 'bg-surface-2 font-medium text-text',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
                {number(item.count)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** How to publish, under the collections in the Filters sheet. */
export function SheetLink({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      className={cn(
        dividedClass,
        'flex min-h-11 items-center px-2 text-[13px] text-text-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
      )}
    >
      {children}
    </a>
  )
}

// ----------------------------------------------------------------- Refine

/** Refine's groups, in the left column and the sheet. */
export const refineClass = 'flex flex-col gap-4'

/** A row in Refine: 44px tall on a touch screen. */
export const refineRowClass =
  'flex w-full items-center gap-2 px-2 py-1.5 text-start text-[13px] leading-snug transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default pointer-coarse:min-h-11'

/** One way of refining, under its name. Options go in a list. */
export function RefineGroup({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={label}>
      <p
        aria-hidden="true"
        className="px-2 py-1.5 font-mono text-[12px] leading-snug text-text-muted"
      >
        {label}
      </p>
      {children}
    </div>
  )
}

/**
 * A checkbox row, as "On this page" sets its sections: the chosen one in a
 * heavier weight, a hidden bold copy holding its width, its box filled and
 * checked, or its colour (swatch) ringed. One that would leave nothing
 * stays in place, dimmed.
 */
export function RefineOption({
  on,
  onClick,
  count,
  mono,
  swatch,
  children,
}: {
  on: boolean
  onClick: () => void
  count: number
  /** A tag, set in the mono face. */
  mono?: boolean
  /** A colour to show in place of the box. */
  swatch?: string
  children: ReactNode
}) {
  const empty = count === 0 && !on
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={onClick}
        disabled={empty}
        className={cn(
          refineRowClass,
          on
            ? 'text-text'
            : empty
              ? 'text-text-muted'
              : 'text-text-secondary hover:text-text',
          mono && 'font-mono text-[12px]',
        )}
      >
        {swatch ? (
          <span
            aria-hidden="true"
            className={cn(
              'img-outlined size-3.5 shrink-0',
              on && 'ring-1 ring-text ring-offset-2 ring-offset-bg',
            )}
            style={{ background: swatch }}
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              'flex size-3.5 shrink-0 items-center justify-center border',
              on ? 'border-brand bg-brand text-bg' : 'border-border-strong',
            )}
          >
            {on ? <CheckIcon className="size-3" /> : null}
          </span>
        )}
        <span className="grid min-w-0">
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1 truncate font-medium"
          >
            {children}
          </span>
          <span
            className={cn(
              'col-start-1 row-start-1 truncate',
              on && 'font-medium',
            )}
          >
            {children}
          </span>
        </span>
        <span className="ms-auto shrink-0 font-mono text-[11px] text-text-muted tabular-nums">
          {number(count)}
        </span>
      </button>
    </li>
  )
}

/** Clears the search and what refines it, keeping the collection and the
 *  order. Only there once something's refined. */
export function RefineReset({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="ms-2 inline-flex min-h-10 items-center self-start text-[13px] text-text-secondary underline decoration-border-strong underline-offset-4 transition-colors duration-150 ease-out hover:text-text hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {t('Reset')}
    </button>
  )
}

// ------------------------------------------------------------ a detail page

/** A link in a plugin's or a theme's page. */
export const detailLinkClass =
  'text-text underline decoration-border-strong underline-offset-3 transition-colors duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** A tag on a plugin's or a theme's page, a link to the directory showing
 *  it: 44px tall on a touch screen. */
export const tagChipClass =
  'flex min-h-8 items-center border border-border-subtle px-2.5 font-mono text-[12px] text-text-secondary transition-colors duration-150 ease-out hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11'

/** A day, short ("Mar 4, 2026"), from a date or a full timestamp. */
export const shortDay = (value: string) =>
  date(
    'shortDate',
    new Date(value.length === 10 ? `${value}T00:00:00Z` : value),
  )

/** A link that leaves the site, in a new tab, with an arrow saying so. */
export function ExternalLink({
  href,
  className = detailLinkClass,
  children,
}: {
  href: string
  className?: string
  children: ReactNode
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
      <span className="sr-only"> {t('(opens in a new tab)')}</span>
      {/* Joined to the text, so the arrow never wraps onto a line alone. */}
      <span className="whitespace-nowrap">
        &#8288;
        <ArrowUpRightIcon className="ms-1 inline size-3.5 -translate-y-px align-middle text-text-muted rtl:-scale-x-100" />
      </span>
    </a>
  )
}

/**
 * A line of facts set apart by dots, in the mono face. Every item carries
 * the dot before it, and the line is drawn a dot's width to the left of
 * its box and clipped there, so a line that wraps never starts with a dot.
 */
export function MetaLine({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'min-w-0 overflow-hidden font-mono leading-snug text-text-muted',
        className,
      )}
    >
      <div className="-ms-[1.5em] flex flex-wrap items-center gap-y-0.5 [&>*]:flex [&>*]:min-w-0 [&>*]:items-center [&>*]:before:w-[1.5em] [&>*]:before:shrink-0 [&>*]:before:text-center [&>*]:before:content-['·']">
        {Children.toArray(children)}
      </div>
    </div>
  )
}

/** A page's Details below xl, two columns under a rule: the terms in the
 *  mono face, the values in the text's. */
export function DetailFacts({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] border-t border-border-subtle text-[14px]">
      {children}
    </dl>
  )
}

export function DetailFact({
  term,
  mono,
  children,
}: {
  term: string
  mono?: boolean
  children: ReactNode
}) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid border-b border-border-subtle py-2.5">
      <dt className="pe-6 font-mono text-[12px] leading-6 text-text-muted">
        {term}
      </dt>
      <dd
        className={cn(
          'min-w-0 leading-6 break-words text-text',
          mono && 'font-mono text-[13px] tabular-nums',
        )}
      >
        {children}
      </dd>
    </div>
  )
}

// The list, grid and filter glyphs, filled, on the icon set's 24 grid.
function ListIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M3 3V7.67H21V3H3ZM3 9.67V14.33H21V9.67H3ZM3 16.33V21H21V16.33H3Z"
        fill="currentColor"
      />
    </svg>
  )
}

/** IconFilter1, from the Central Icon System's filled square set. */
function FilterIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M3 3V8.41421L9 14.4142V22.2808L15 20.7808V14.4142L21 8.41421V3H3Z"
        fill="currentColor"
      />
    </svg>
  )
}

function GridIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M3 3V11H11V3H3ZM13 3V11H21V3H13ZM3 13V21H11V13H3ZM13 13V21H21V13H13Z"
        fill="currentColor"
      />
    </svg>
  )
}

/**
 * A theme's or plugin's repository, under what it says about itself: the
 * GitHub mark and the repository's owner/name, opening it on GitHub. The
 * first place to look for its code, so it's a button, not a fact among
 * the details.
 */
export function RepoLink({ href }: { href: string }) {
  const name = new URL(href).pathname
    .split('/')
    .filter(Boolean)
    .slice(0, 2)
    .join('/')
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="mt-5 inline-flex min-h-10 max-w-full items-center gap-2 border border-border-strong px-3 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96]"
    >
      <GithubIcon className="size-4 shrink-0" />
      <span className="truncate">{name}</span>
      <span className="sr-only"> {t('on GitHub (opens in a new tab)')}</span>
      <ArrowUpRightIcon className="size-3.5 shrink-0 text-text-muted rtl:-scale-x-100" />
    </a>
  )
}
