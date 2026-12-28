import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  SideFact,
  SideFacts,
  detailLinkClass,
  shortDay,
} from '@/components/Detail'
import { countClass } from '@/components/DirectoryNav'
import {
  jumpToNextAnchor,
  sectionsClass,
  sideLinkClass,
} from '@/components/ManualLayout'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import type { Maker } from '@/lib/makers'
import { cn } from '@/lib/utils'

type MakerSection = {
  id: 'themes' | 'plugins'
  label: string
  count: number
}

export const sectionsOf = (maker: Maker) =>
  (
    [
      { id: 'plugins', label: t('Plugins'), count: maker.plugins.length },
      { id: 'themes', label: t('Themes'), count: maker.themes.length },
    ] satisfies Array<MakerSection>
  ).filter((section) => section.count > 0)

/** The last section whose heading has come past the middle of the window, or
 *  the first. A picked one stays marked until the next scroll, as a short last
 *  section may not reach that far. */
function useSectionOnShow(sections: Array<MakerSection>) {
  const ids = sections.map((section) => section.id).join()
  const [active, setActive] = useState(sections[0]?.id)
  const picked = useRef(false)
  useEffect(() => {
    let frame = 0
    let settle = 0
    const update = () => {
      frame = 0
      if (picked.current) {
        clearTimeout(settle)
        settle = window.setTimeout(() => (picked.current = false), 150)
        return
      }
      const [first, ...rest] = ids.split(',') as Array<MakerSection['id']>
      setActive(
        rest.reverse().find((id) => {
          const heading = document.getElementById(id)
          return heading
            ? heading.getBoundingClientRect().top < innerHeight / 2
            : false
        }) ?? first,
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    }
  }, [ids])
  const pick = (id: MakerSection['id']) => {
    picked.current = true
    setActive(id)
  }
  return [active, pick] as const
}

export function SectionLinks({
  maker,
  className,
}: {
  maker: Maker
  className?: string
}) {
  const sections = sectionsOf(maker)
  const [active, pick] = useSectionOnShow(sections)
  return (
    <nav aria-label={t('On this page')}>
      <ol className="max-lg:flex max-lg:gap-2">
        {sections.map(({ id, label, count }) => {
          const on = id === active
          return (
            <li key={id} className="max-lg:flex-1">
              <a
                href={`#${id}`}
                aria-current={on ? 'location' : undefined}
                onClick={() => {
                  pick(id)
                  jumpToNextAnchor()
                }}
                className={cn(
                  sideLinkClass,
                  'flex items-baseline justify-between gap-3 max-lg:min-h-11 max-lg:items-center max-lg:border max-lg:border-border-subtle max-lg:px-3 max-lg:text-text max-lg:aria-[current]:bg-transparent max-lg:aria-[current]:font-normal',
                  className,
                )}
              >
                <span className="truncate">{label}</span>
                <span className={countClass}>{number(count)}</span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

type Fact = { term: string; value: ReactNode; mono?: boolean }

function factsOf(maker: Maker): Array<Fact> {
  const work = [...maker.themes, ...maker.plugins]
  const stars = work.reduce((sum, one) => sum + one.stars, 0)
  const latest = [
    ...maker.themes.map((theme) => theme.added),
    ...maker.plugins.map((plugin) => plugin.addedAt),
  ]
    .filter((day) => day !== null)
    .sort()
    .at(-1)
  const facts: Array<Fact> = []
  if (maker.rank)
    facts.push({
      term: t('Rank'),
      value: (
        <a href="/makers/" className={detailLinkClass}>
          #{number(maker.rank)}
        </a>
      ),
      mono: true,
    })
  if (stars) facts.push({ term: t('Stars'), value: number(stars), mono: true })
  if (latest) facts.push({ term: t('Latest release'), value: shortDay(latest) })
  return facts
}

export function MakerFactsColumn({ maker }: { maker: Maker }) {
  return (
    <aside data-manual-sections className={sectionsClass}>
      <ScrollArea
        className="h-auto max-h-(--most) [--most:calc(100dvh-var(--nav-h)-5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-(--most)"
        scrollFade
      >
        <p
          aria-hidden="true"
          className="mb-2 py-1.5 ps-3 font-mono text-[13px] leading-[18px] text-text-muted"
        >
          {t('On this page')}
        </p>
        <SectionLinks maker={maker} className="ps-3" />
        <div className="mt-8">
          <SideFacts label={t('Details')}>
            {factsOf(maker).map(({ term, value, mono }) => (
              <SideFact key={term} term={term} mono={mono}>
                {value}
              </SideFact>
            ))}
          </SideFacts>
        </div>
      </ScrollArea>
    </aside>
  )
}

/** The facts side by side, where there's no right column: over their work on a
 *  phone or tablet, or small in the left column (`compact`). */
export function MakerFactsRow({
  maker,
  compact = false,
  className,
}: {
  maker: Maker
  compact?: boolean
  className?: string
}) {
  return (
    <dl
      className={cn(
        'flex',
        compact ? 'gap-4' : 'border-y border-border-subtle',
        className,
      )}
    >
      {factsOf(maker).map(({ term, value }) => (
        <div
          key={term}
          className={cn(
            'flex flex-col',
            compact
              ? 'gap-0.5 last:ms-auto only:ms-0'
              : 'flex-1 gap-1 border-border-subtle py-3 not-first:border-s not-first:ps-4',
          )}
        >
          <dt
            className={cn(
              'font-mono whitespace-nowrap text-text-muted',
              compact ? 'text-[11px] leading-4' : 'text-[12px]',
            )}
          >
            {term}
          </dt>
          <dd
            className={cn(
              'font-mono whitespace-nowrap text-text tabular-nums',
              compact ? 'text-[12px] leading-[18px]' : 'text-[15px]',
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The right column's place while the maker loads. */
export function MakerFactsSkeleton() {
  return (
    <aside data-manual-sections aria-hidden="true" className={sectionsClass}>
      <div className="flex flex-col gap-3.5 ps-3 pe-2 pt-1.5">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="mt-1 h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
      </div>
    </aside>
  )
}
