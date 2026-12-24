import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { detailLinkClass, shortDay } from '@/components/DirectoryToolbar'
import {
  OnThisPage,
  SideFact,
  SideFacts,
  sectionsClass,
} from '@/components/ManualLayout'
import { Skeleton } from '@/components/ui/skeleton'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import type { Maker } from '@/lib/makers'
import { cn } from '@/lib/utils'

export type MakerSection = {
  id: 'themes' | 'plugins'
  label: string
  count: number
}

/** What a maker has made, one entry for each kind they have. */
export const sectionsOf = (maker: Maker) =>
  (
    [
      { id: 'themes', label: t('Themes'), count: maker.themes.length },
      { id: 'plugins', label: t('Plugins'), count: maker.plugins.length },
    ] satisfies Array<MakerSection>
  ).filter((section) => section.count > 0)

type Fact = { term: string; value: ReactNode; mono?: boolean }

/** Their work in numbers: their place in the makers list and the stars that
 *  give it, if they have any, and the day their newest was listed. */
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

/** The facts as a theme's or a plugin's page lists its details, with how
 *  many they've made of each kind. */
function MakerDetails({ maker }: { maker: Maker }) {
  const facts = factsOf(maker)
  facts.splice(
    -1,
    0,
    ...sectionsOf(maker).map(({ label, count }) => ({
      term: label,
      value: number(count),
      mono: true,
    })),
  )
  return (
    <SideFacts label={t('Details')}>
      {facts.map(({ term, value, mono }) => (
        <SideFact key={term} term={term} mono={mono}>
          {value}
        </SideFact>
      ))}
    </SideFacts>
  )
}

/** The right column, as on a theme's or a plugin's page: the sections, where
 *  there are two to go between, then the details. */
export function MakerFactsColumn({ maker }: { maker: Maker }) {
  const headings = useMemo(
    () =>
      sectionsOf(maker).map(({ id, label }) => ({
        id,
        text: label,
        level: 2 as const,
      })),
    [maker],
  )
  return (
    <OnThisPage headings={headings}>
      <MakerDetails maker={maker} />
    </OnThisPage>
  )
}

/** The facts side by side over their work, where there's no right column. */
export function MakerFactsRow({
  maker,
  className,
}: {
  maker: Maker
  className?: string
}) {
  return (
    <dl className={cn('flex border-y border-border-subtle', className)}>
      {factsOf(maker).map(({ term, value }) => (
        <div
          key={term}
          className="flex flex-1 flex-col gap-1 border-border-subtle py-3 not-first:border-s not-first:ps-4"
        >
          <dt className="font-mono text-[12px] text-text-muted">{term}</dt>
          <dd className="font-mono text-[15px] whitespace-nowrap text-text tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The right column's place while the maker loads, which the footer is fitted
 *  beside. */
export function MakerFactsSkeleton() {
  return (
    <aside data-manual-sections aria-hidden="true" className={sectionsClass}>
      <div className="flex flex-col gap-3.5 pt-1.5 pr-2 pl-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="mt-1 h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
      </div>
    </aside>
  )
}
