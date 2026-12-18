import type { ReactNode, SVGProps } from 'react'
import { Select } from '@base-ui/react/select'
import { t } from '@/i18n/site'
import { CheckIcon, ChevronDownIcon } from '@/components/icons'
import { fieldClass } from '@/components/SearchField'
import { cn } from '@/lib/utils'

/**
 * The bar above a directory's results, shared by the plugin and theme
 * directories so the two read as one: the search, then the sort and the
 * view on the same row, then the count. On a phone the search takes the
 * row, the controls move to the row below with Filters, and the count to
 * a line of its own under them.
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
  countRef,
}: {
  /** The SearchField, which takes the rest of the row. */
  search: ReactNode
  sort: ReactNode
  view: ReactNode
  /** A DirectoryCount. */
  count: ReactNode
  /** The phone's Filters button, shown below lg, where the left column hides. */
  filters?: ReactNode
  countRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">{search}</div>
        <div className="hidden gap-2 sm:flex">
          {sort}
          {view}
        </div>
      </div>
      {/* On a phone the search takes the row above, so the sort, the view
          and Filters share this row and the count drops to a line of its
          own below them, where it has the width to say what's showing. */}
      <div
        ref={countRef}
        className="mt-3 flex flex-wrap items-center gap-2 border-b border-border-subtle pb-3 sm:min-h-10"
      >
        <div className="order-last min-w-0 basis-full sm:order-none sm:me-auto sm:basis-auto">
          {count}
        </div>
        <div className="flex gap-2 sm:hidden">
          {sort}
          {view}
        </div>
        {filters ? (
          <div className="ms-auto flex lg:hidden">{filters}</div>
        ) : null}
      </div>
    </>
  )
}

/** A control in the search field's box. */
export const directoryControlClass = cn(fieldClass, 'flex shrink-0 font-mono')

/**
 * How many results there are, and in which group when one is picked:
 * "980 plugins · Widgets". Announced as it changes.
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
    <p
      aria-live="polite"
      className="truncate font-mono text-[12px] leading-snug text-text-muted tabular-nums"
    >
      {text}
      {group ? <span className="text-text-secondary"> · {group}</span> : null}
    </p>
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
          'relative min-w-51 cursor-pointer items-center ps-3 pe-9 text-start select-none hover:bg-surface-2 data-popup-open:bg-surface-2',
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
                className="invisible col-start-1 row-start-1 whitespace-nowrap"
              >
                {label}
              </span>
            ),
          )}
        </span>
        <ChevronDownIcon className="pointer-events-none absolute end-2.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" />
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
                  className="flex h-10 cursor-pointer items-center gap-3 ps-3 pe-3 whitespace-nowrap outline-none select-none data-highlighted:bg-surface-2"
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
        'relative flex w-10 items-center justify-center text-text-muted hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-surface-2 aria-pressed:text-text',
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
      className={cn(directoryControlClass, 'divide-x divide-border-strong')}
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
 * measure, up to 72rem, for the results; the right one stays empty.
 */
export const directoryFrameClass =
  'grid gap-12 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-8 xl:grid-cols-[minmax(16rem,1fr)_minmax(0,72rem)_minmax(16rem,1fr)]'

/** Where a directory's results sit in that frame: the middle column. */
export const directoryColumnClass = 'min-w-0 lg:col-start-2'

/** The grid view's columns: as many as fit at 15rem or wider, the same in
 *  both directories. */
export const directoryGridClass =
  'grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6 gap-y-10'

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

// The owner's list and grid glyphs, filled, on the icon set's 24 grid.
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
