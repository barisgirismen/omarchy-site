import type { MouseEvent, ReactNode } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  sectionsClass,
  sideLinkClass,
  sideListClass,
} from '@/components/ManualLayout'
import { number } from '@/i18n/format'
import { cn } from '@/lib/utils'

/** A row of a directory's list: a collection, with how many it holds, or
 *  another of its pages. */
export type DirectoryItem = {
  key: string
  label: string
  href: string
  count?: number
  /** Ruled off from the rows above. */
  divided?: boolean
}

export const dividedClass = 'mt-3 border-t border-border-subtle pt-3'
export const countClass =
  'shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums'

type ListProps = {
  items: DirectoryItem[]
  active?: string | null
  /** The page is one of the active collection's, not the collection. */
  within?: boolean
  /** On the directory itself a collection is picked in place. */
  onPick?: (key: string) => void
}

function DirectoryLinks({ items, active, within, onPick }: ListProps) {
  const pick = (event: MouseEvent, { key, count }: DirectoryItem) => {
    const { button, metaKey, ctrlKey, shiftKey, altKey } = event
    if (!onPick || count === undefined) return
    if (button || metaKey || ctrlKey || shiftKey || altKey) return
    event.preventDefault()
    onPick(key)
  }
  return (
    <ul>
      {items.map((item) => (
        <li key={item.key} className={item.divided ? dividedClass : undefined}>
          <a
            href={item.href}
            aria-current={
              item.key === active ? (within ? 'true' : 'page') : undefined
            }
            onClick={(event) => pick(event, item)}
            className={cn(
              sideLinkClass,
              'flex items-baseline justify-between gap-3',
            )}
          >
            <span className="truncate">{item.label}</span>
            {item.count === undefined ? null : (
              <span className={countClass}>{number(item.count)}</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * The left column: the directory's list, then its filters or a page's
 * details (children) where there's no right column for them. A directory's
 * filters get their own right column here (filters).
 */
export function DirectoryNav({
  label,
  children,
  filters = false,
  ...list
}: ListProps & { label: string; children?: ReactNode; filters?: boolean }) {
  return (
    <>
      <aside
        aria-label={label}
        data-manual-toc
        // manual-toc-scroll.ts can mark it before it hydrates.
        suppressHydrationWarning
        className={sideListClass}
      >
        <ScrollArea className="h-[calc(100dvh-var(--nav-h)-5rem)]" scrollFade>
          <div className="pe-[calc(var(--manual-start)-0.5rem)]">
            <nav aria-label={label}>
              <DirectoryLinks {...list} />
            </nav>
            {children ? (
              <div className={cn(dividedClass, 'pb-3 min-[90rem]:hidden')}>
                {children}
              </div>
            ) : null}
          </div>
        </ScrollArea>
      </aside>
      {filters ? (
        <aside
          data-manual-sections
          className={cn(sectionsClass, 'row-start-1')}
        >
          <ScrollArea
            className="h-auto max-h-(--most) [--most:calc(100dvh-var(--nav-h)-5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-(--most)"
            scrollFade
          >
            <div className="ps-1 pb-3">{children}</div>
          </ScrollArea>
        </aside>
      ) : null}
    </>
  )
}

/** The list on a phone or tablet, folded up above the page. */
export function DirectoryPhoneNav({
  label,
  ...list
}: ListProps & { label: string }) {
  return (
    <details className="mb-8 border border-border-subtle lg:hidden">
      <summary className="cursor-pointer px-4 py-2.5 font-mono text-[13px] text-text-secondary select-none">
        {list.items.find((item) => item.key === list.active)?.label ?? label}
      </summary>
      <div className="scroll-accent max-h-80 overflow-y-auto border-t border-border-subtle p-2">
        <DirectoryLinks {...list} />
      </div>
    </details>
  )
}
