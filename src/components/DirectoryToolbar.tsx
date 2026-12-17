import type { ReactNode, SVGProps } from 'react'
import { t } from '@/i18n/site'
import { ChevronDownIcon } from '@/components/icons'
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

/**
 * The sort: a native select (its list is the system's, on every device)
 * dressed as the search field, as wide as the order it shows. The select is
 * laid over the box, unseen, at the 16px a phone needs to not zoom in.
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
  const shown = options.find((option) => option.value === value)
  return (
    <label
      className={cn(
        directoryControlClass,
        'relative items-center ps-3 pe-10 has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-ring',
      )}
    >
      <span className="sr-only">{t('Sort by')}</span>
      <span aria-hidden="true" className="truncate">
        {shown?.label}
      </span>
      <ChevronDownIcon className="pointer-events-none absolute end-2.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="absolute inset-0 cursor-pointer appearance-none text-base opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export type DirectoryView = 'list' | 'grid'

/** The view: list or grid, two squares in the search field's box. */
export function DirectoryViewToggle({
  value,
  onChange,
}: {
  value: DirectoryView
  onChange: (value: DirectoryView) => void
}) {
  const option = (view: DirectoryView, label: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={value === view}
      onClick={() => onChange(view)}
      className="relative flex w-10 items-center justify-center text-text-muted hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-surface-2 aria-pressed:text-text"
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
 * A directory page's columns from lg, for its frame's grid: the filtering
 * column, then the results out to the window's right edge. The first column
 * ends exactly where the filtering column's rule is (that column is nudged
 * right to line up with the navbar's logo, and from 100rem it's fixed to
 * the window at the same place), so the results are as far from that rule
 * as from the window's right edge: 2rem, and 3.5rem from xl.
 */
export const directoryFrameClass =
  'grid gap-12 lg:grid-cols-[calc(var(--nav-split-left,2rem)-0.5rem-var(--nav-split-right,1.5rem)+var(--manual-sections-w,16rem))_minmax(0,1fr)] lg:gap-x-8 xl:gap-x-14'

/** Where a directory's results sit in that frame: the second column, kept
 *  off the window's right edge by the same gap they have on their left. */
export const directoryColumnClass =
  'min-w-0 lg:col-start-2 lg:pe-[calc(2rem-var(--nav-split-right,1.5rem))] xl:pe-[calc(3.5rem-var(--nav-split-right,1.5rem))]'

/** The grid view's columns: as many as fit at 17rem or wider, the same in
 *  both directories. */
export const directoryGridClass =
  'grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-x-6 gap-y-10'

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
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2 5H22V6.5H2V5ZM2 11.25H22V12.75H2V11.25ZM2 17.5H22V19H2V17.5Z"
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
