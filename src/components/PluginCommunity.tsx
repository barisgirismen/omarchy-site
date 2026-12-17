import { t } from '@/i18n/site'
import { date, number } from '@/i18n/format'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@/components/icons'
import { RailBar, useRail } from '@/components/Rail'
import { Button } from '@/components/ui/button'
import contestsData from '@/data/contests.json'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginEntry } from '@/lib/plugin-catalogue'
import type { PluginCommunity } from '@/lib/plugin-community'
import { cn } from '@/lib/utils'

type Contest = (typeof contestsData.contests)[number]
type Winner = Contest['winners'][number]

const link =
  'inline-flex min-h-10 shrink-0 items-center gap-2 py-2 text-sm font-medium whitespace-nowrap text-text underline decoration-current underline-offset-4 transition-colors duration-150 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring [&_svg]:size-5 [&_svg]:shrink-0'
const meta = 'font-mono text-xs text-text-muted tabular-nums'
const money = (dollars: number) => `$${number(dollars)}`

/** How tall the growth chart is, in cells. */
const ROWS = 8

/**
 * The catalogue's size every few days, drawn as columns of square cells in
 * the theme's field colors, the hero's pixels: each column's top cell lit,
 * the latest one at its crest. Pointing at a column reads it out below.
 */
function GrowthChart({
  growth,
  since,
}: {
  growth: PluginCommunity['growth']
  since: string | null
}) {
  const last = growth.length - 1
  const [at, setAt] = useState(last)
  const most = growth[last]?.total || 1
  const shown = growth[at] ?? growth[last]
  if (!shown) return null
  const first = growth[0]
  return (
    <figure className="min-w-0">
      <div
        role="img"
        aria-label={`${t('Plugins in the catalogue, over time')}: ${number(first.total)} → ${number(growth[last].total)}`}
        className="grid gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${growth.length}, minmax(0, 1fr))`,
        }}
        onPointerLeave={() => setAt(last)}
      >
        {growth.map((stretch, i) => {
          const filled = Math.max(1, Math.round((stretch.total / most) * ROWS))
          const pointed = i === at && at !== last
          return (
            <div
              key={stretch.end}
              className="flex flex-col-reverse gap-[2px]"
              onPointerEnter={() => setAt(i)}
            >
              {Array.from({ length: ROWS }, (_, row) => (
                <span
                  key={row}
                  className={cn(
                    'aspect-square w-full',
                    row >= filled
                      ? 'bg-border-subtle/40'
                      : row === filled - 1
                        ? i === last || pointed
                          ? 'bg-(--t-field-crest)'
                          : 'bg-(--t-field-lit)'
                        : pointed
                          ? 'bg-(--t-field-mid)'
                          : 'bg-(--t-field-dim)',
                  )}
                />
              ))}
            </div>
          )
        })}
      </div>
      <figcaption className={cn(meta, 'mt-3 flex justify-between gap-4')}>
        <span>{date('monthDay', new Date(since ?? first.end), 'UTC')}</span>
        <span className="text-text-secondary">
          {date('monthDay', new Date(shown.end), 'UTC')} ·{' '}
          <span className="text-text">{number(shown.total)}</span>{' '}
          {t('plugins')}
        </span>
      </figcaption>
    </figure>
  )
}

function Figure({
  value,
  label,
  big = false,
}: {
  value: number
  label: string
  big?: boolean
}) {
  return (
    <div className={big ? 'col-span-2 md:col-span-1' : undefined}>
      <dt className="sr-only">{label}</dt>
      <dd
        className={cn(
          'font-sans font-semibold tracking-tight text-text tabular-nums',
          big ? 'text-4xl' : 'text-xl',
        )}
      >
        {number(value)}
      </dd>
      <dd aria-hidden="true" className="mt-0.5 text-sm text-text-secondary">
        {label}
      </dd>
    </div>
  )
}

/** The size of the community: how many plugins, by how many makers, how
 *  fast it grows, and the growth itself. */
export function PluginGrowth({ community }: { community: PluginCommunity }) {
  return (
    <div className="ring-elevation mt-6 grid gap-6 bg-surface p-5 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:items-end md:gap-10 lg:mt-10 lg:p-6">
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-1">
        <Figure
          big
          value={community.total}
          label={t('plugins, and counting')}
        />
        <Figure value={community.makers} label={t('people making them')} />
        <Figure value={community.perDay} label={t('new a day, past 30 days')} />
      </dl>
      <GrowthChart growth={community.growth} since={community.since} />
    </div>
  )
}

function Rank({ rank }: { rank: number }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 min-w-6 items-center justify-center px-1.5 font-mono text-xs font-semibold tabular-nums',
        rank === 1
          ? 'bg-brand-fill text-brand-ink'
          : 'bg-surface-2 text-text-secondary',
      )}
    >
      #{rank}
    </span>
  )
}

/** One winner: its screenshot, place, prize and maker, linking to the
 *  plugin's page here, or its result on the contest site when the plugin
 *  has since left the catalogue. */
function WinnerCard({
  contest,
  winner,
  plugin,
}: {
  contest: Contest
  winner: Winner
  plugin: PluginEntry | undefined
}) {
  return (
    <a
      href={plugin ? pluginHref(plugin) : `${contest.url}/${winner.slug}`}
      draggable={false}
      className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      {plugin?.thumb ? (
        <img
          src={plugin.thumb}
          alt=""
          width={720}
          height={405}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="img-outlined aspect-video w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="img-outlined flex aspect-video w-full items-center justify-center bg-surface font-mono text-2xl font-semibold text-text-muted"
        >
          {plugin?.initials ?? winner.name.slice(0, 2).toUpperCase()}
        </div>
      )}
      <div className="mt-4 flex items-center gap-2">
        <Rank rank={winner.rank} />
        <span className={cn(meta, 'text-text')}>{money(winner.prize)}</span>
      </div>
      <h4 className="mt-2 truncate text-lg font-medium tracking-tight text-text group-hover:text-brand">
        {winner.name}
      </h4>
      <p className={cn(meta, 'mt-0.5 truncate')}>{winner.author}</p>
      {plugin?.description ? (
        <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-text-secondary">
          {t(plugin.description)}
        </p>
      ) : null}
    </a>
  )
}

/** A contest's winners on a rail, with its arrows and bar. Remounted for
 *  each contest, so a switch starts it at first place. */
function ContestRail({
  contest,
  plugins,
  tabs,
}: {
  contest: Contest
  plugins: Map<string, PluginEntry>
  tabs: ReactNode
}) {
  const count = contest.winners.length
  const rail = useRail<HTMLOListElement>({ count, align: 'start' })
  const turn = (dir: 1 | -1) =>
    rail.glideTo(Math.max(0, Math.min(count - 1, rail.nearest() + dir)))

  return (
    <>
      <div className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 sm:px-6">
        {tabs}
        <p className={meta}>
          {contest.votes ? (
            <>
              {number(contest.contestants ?? 0)} {t('plugins')} ·{' '}
              {number(contest.votes)} {t('votes')}
            </>
          ) : (
            t('Picked by Omarchy Core')
          )}{' '}
          · {money(contest.pool)} {t('to the top')} {number(count)}
        </p>
        <div className="ml-auto flex items-center gap-2 max-sm:hidden">
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Previous winners')}
            disabled={rail.atStart}
            onClick={() => turn(-1)}
          >
            <ChevronLeftIcon className="size-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Next winners')}
            disabled={rail.atEnd}
            onClick={() => turn(1)}
          >
            <ChevronRightIcon className="size-5" />
          </Button>
        </div>
      </div>

      <ol
        ref={rail.scroller}
        {...rail.scrollerProps}
        aria-label={t(contest.title)}
        className="rail-bare rail-column mt-6 flex cursor-grab snap-x snap-mandatory gap-6 overflow-x-auto select-none active:cursor-grabbing motion-reduce:scroll-auto"
      >
        {contest.winners.map((winner, i) => (
          <li
            key={winner.slug}
            data-slide={i}
            // Four to a view on a wide window, or three for a podium alone,
            // gaps subtracted first. A card peeking in from the bleed is
            // dimmed by how much of it is in the column, as the rail lights
            // its slides.
            className={cn(
              'w-[80%] shrink-0 snap-start opacity-[calc(0.4+0.6*var(--rail-lit,1))] brightness-[calc(0.75+0.25*var(--rail-lit,1))] sm:w-[calc((100%_-_1.5rem)/2)] md:w-[calc((100%_-_3rem)/3)]',
              count > 3 && 'lg:w-[calc((100%_-_4.5rem)/4)]',
            )}
          >
            <WinnerCard
              contest={contest}
              winner={winner}
              plugin={plugins.get(winner.id)}
            />
          </li>
        ))}
      </ol>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <RailBar rail={rail} />
      </div>
    </>
  )
}

/** The plugin contests: a switch between them over one rail of winners. */
export function PluginContests({ plugins }: { plugins: Array<PluginEntry> }) {
  const byId = new Map(plugins.map((p) => [p.id, p]))
  const { contests } = contestsData
  const [shown, setShown] = useState(0)
  const contest = contests[shown] ?? contests[0]
  if (!contest) return null
  const paid = contests.reduce((sum, c) => sum + c.pool, 0)

  const tabs = (
    <div
      role="group"
      aria-label={t('Plugin contests')}
      className="flex flex-wrap gap-2"
    >
      {contests.map((c, i) => (
        <button
          key={c.url}
          type="button"
          aria-pressed={i === shown}
          onClick={() => setShown(i)}
          className={cn(
            'inline-flex min-h-10 items-center gap-2 border px-3 font-mono text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            i === shown
              ? 'border-brand text-text'
              : 'border-border-subtle text-text-muted hover:border-border-strong hover:text-text',
          )}
        >
          {t(c.title)}
          <span className="text-text-muted max-sm:hidden">{t(c.season)}</span>
        </button>
      ))}
    </div>
  )

  return (
    <div className="mt-16 lg:mt-20">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 sm:px-6">
        <div className="max-w-xl">
          <h3 className="text-xl font-semibold tracking-tight text-text">
            {t('Plugin contests')}
          </h3>
          <p className="mt-2 text-[15px] leading-relaxed text-text-secondary [text-wrap:pretty]">
            {t('Makers put their best plugins up for prize money.')}{' '}
            <span className="text-text">{money(paid)}</span>{' '}
            {t('paid out so far.')}
          </p>
        </div>
        <a href={contest.url} className={cn(link, 'max-sm:hidden')}>
          {t('See the results')}
          <ArrowRightIcon className="rtl:-scale-x-100" aria-hidden="true" />
        </a>
      </div>

      <ContestRail
        key={contest.url}
        contest={contest}
        plugins={byId}
        tabs={tabs}
      />

      <div className="mx-auto max-w-6xl px-4 sm:hidden">
        <a href={contest.url} className={cn(link, 'mt-4')}>
          {t('See the results')}
          <ArrowRightIcon className="rtl:-scale-x-100" aria-hidden="true" />
        </a>
      </div>
    </div>
  )
}
