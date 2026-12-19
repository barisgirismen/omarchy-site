import type { ReactNode } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { sectionsClass } from '@/components/ManualLayout'
import { cn } from '@/lib/utils'

/**
 * A directory's filters in the right column, where a chapter has "On this
 * page" and a theme its details, from the sides breakpoint up (styles.css):
 * the left column lists where you can go, the right one what refines the
 * page you're on. Below it there's no right column, and the left column
 * holds them under its links instead (ThemesNav, PluginsNav), which hide
 * their copy from the breakpoint up. Both copies are drawn from the start,
 * so neither moves in once the page hydrates.
 */
export function FiltersColumn({ children }: { children: ReactNode }) {
  return (
    <aside
      // The same mark as "On this page": on wide windows the footer ends
      // where this column starts rather than running on under it (styles.css).
      data-manual-sections
      className={cn(sectionsClass, 'col-start-3 row-start-1')}
    >
      <ScrollArea
        className="h-auto max-h-[calc(100dvh-var(--nav-h)-5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-5rem)]"
        scrollFade
      >
        {/* Its labels start under the search icon, as "On this page" does. */}
        <div className="pb-3 pl-1">{children}</div>
      </ScrollArea>
    </aside>
  )
}
