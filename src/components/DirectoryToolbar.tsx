import type { ReactNode, Ref } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Select } from '@base-ui/react/select'
import {
  CheckIcon,
  ChevronDownIcon,
  CrossIcon,
  FilterIcon,
} from '@/components/icons'
import { countClass, dividedClass } from '@/components/DirectoryNav'
import type { DirectoryItem } from '@/components/DirectoryNav'
import { SearchField, fieldClass } from '@/components/SearchField'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { cn } from '@/lib/utils'

/** Where a directory's results or a detail page sit in DirectoryFrame. */
export const directoryColumnClass = 'min-w-0 pb-8 lg:col-start-2'

/** The cards' columns: three at most, fewer where one would be narrower than
 *  15rem, and two on a phone. */
export const directoryGridClass =
  'grid max-sm:grid-cols-2 max-sm:gap-3 grid-cols-[repeat(auto-fill,minmax(max(15rem,calc((100%-2.5rem)/3)),1fr))] gap-5'

export const directoryControlClass = cn(
  fieldClass,
  'flex shrink-0 font-mono max-sm:h-11',
)

/**
 * The bar above a directory's results: search, sort and, where there's no
 * left column, Filters. Every control has the search field's box. How many
 * match is said in the field.
 */
export function DirectoryToolbar<T extends string>({
  toolbarRef,
  query,
  onSearch,
  label,
  placeholder,
  total,
  text,
  status = text,
  sort,
  sorts,
  onSort,
  children,
}: {
  toolbarRef?: Ref<HTMLDivElement>
  query: string
  onSearch: (query: string) => void
  label: string
  placeholder: string
  /** How many match, or null while that isn't known. */
  total: number | null
  /** The same in words: "980 plugins". */
  text: string
  /** What a screen reader hears when the results change. */
  status?: string
  sort: T
  sorts: ReadonlyArray<{ value: T; label: string }>
  onSort: (sort: T) => void
  /** DirectoryFilters. */
  children: ReactNode
}) {
  return (
    <div ref={toolbarRef} className="flex flex-wrap gap-2">
      <div
        className={cn(
          'min-w-0 basis-full max-sm:[&_input]:h-11 md:flex-1 md:basis-0 [&_input::-webkit-search-cancel-button]:hidden',
          query && 'sm:[&_input]:pe-36 [&_input]:pe-24',
        )}
      >
        <SearchField
          value={query}
          onChange={onSearch}
          placeholder={total ? `${t('Search')} ${text}` : placeholder}
          label={label}
          trailing={
            query ? (
              <span className="flex items-center gap-2.5">
                {total === null ? null : (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none font-mono text-xs text-text-muted tabular-nums"
                  >
                    <span className="sm:hidden">{number(total)}</span>
                    <span className="max-sm:hidden">{text}</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSearch('')}
                  aria-label={t('Clear search')}
                  className="relative flex size-6 items-center justify-center text-text-muted transition-colors duration-150 ease-out before:absolute before:-inset-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <CrossIcon className="size-4" />
                </button>
              </span>
            ) : null
          }
        />
      </div>
      <div className="flex min-w-0 flex-1 gap-2 sm:flex-none">
        <DirectorySort value={sort} options={sorts} onChange={onSort} />
      </div>
      <div className="ms-auto flex lg:hidden">{children}</div>
      <p aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  )
}

/** Every order there is. The control is as wide as the longest, so picking
 *  another never resizes it, and it's the same in every directory. */
const sortNames = () => [
  t('Popular'),
  t('Newest'),
  t('Recently updated'),
  t('Name'),
]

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

export function ShowMore({
  shown,
  total,
  onClick,
  disabled,
  className,
}: {
  shown: number
  total: number
  onClick: () => void
  disabled?: boolean
  className?: string
}) {
  if (shown >= total) return null
  return (
    <div
      className={cn(
        'mt-10 flex flex-col items-center gap-3 border-t border-border-subtle pt-8',
        className,
      )}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="flex h-10 items-center border border-border-strong px-5 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96] disabled:opacity-60"
      >
        {t('Show more')}
      </button>
      <p className="font-mono text-[12px] text-text-muted tabular-nums">
        {number(shown)} {t('of')} {number(total)}
      </p>
    </div>
  )
}

/** The phone's Filters: a sheet with what the left column has. */
export function DirectoryFilters({
  refined,
  show,
  items,
  active,
  onPick,
  children,
}: {
  /** How many things narrow the list. */
  refined: number
  /** What the button that closes it says: "Show 12 themes". */
  show: string
  items: DirectoryItem[]
  active: string
  onPick: (key: string) => void
  children?: ReactNode
}) {
  const row =
    'flex min-h-11 w-full items-center gap-3 px-2 text-start text-[13px] text-text-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
  return (
    <Dialog.Root>
      <Dialog.Trigger
        className={cn(
          directoryControlClass,
          'min-w-11 items-center justify-center gap-1.5 text-text-muted transition-[border-color,scale] duration-150 ease-out hover:text-text active:scale-[0.96] sm:min-w-10',
          refined > 0 && 'border-text px-2.5 text-(--brand-text)',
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
            <ul>
              {items.map(({ key, label, href, count, divided }) => (
                <li key={key} className={divided ? dividedClass : undefined}>
                  {count === undefined ? (
                    <a href={href} className={row}>
                      {label}
                    </a>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={key === active}
                      onClick={() => onPick(key)}
                      className={cn(
                        row,
                        key === active && 'bg-surface-2 font-medium text-text',
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      <span className={countClass}>{number(count)}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {children ? <div className={dividedClass}>{children}</div> : null}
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

export const refineClass = 'flex flex-col gap-4'
export const refineRowClass =
  'flex w-full items-center gap-2 px-2 py-1.5 text-start text-[13px] leading-snug transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default pointer-coarse:min-h-11'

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

/** A checkbox. One that would leave nothing stays in place, dimmed. */
export function RefineOption({
  on,
  onClick,
  count,
  mono,
  swatch,
  mark,
  children,
}: {
  on: boolean
  onClick: () => void
  count: number
  mono?: boolean
  /** A color to show in place of the box. */
  swatch?: string
  /** The icon that says this on a card. */
  mark?: ReactNode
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
        {/* A bold copy, hidden, holds the width. */}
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
        {mark}
        <span className={cn(countClass, 'ms-auto')}>{number(count)}</span>
      </button>
    </li>
  )
}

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
