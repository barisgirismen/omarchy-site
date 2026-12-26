import { t } from '@/i18n/site'
import { date, number } from '@/i18n/format'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@/components/icons'
import { RAIL_LEAD, RailBar, useRail } from '@/components/Rail'
import { Button } from '@/components/ui/button'
import { directoryControlClass } from '@/components/DirectoryToolbar'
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
/** A news post's path, as the router takes it. */
const NEWS_PATH = /^\/news\/(\d{4})\/(\d{2})\/([^/]+)\/$/

/** How tall the growth chart is, in cells. */
const ROWS = 8
/** How wide each week's column is, in cells. */
const WEEK_CELLS = 2

/** A week as the chart reads it out: "Week of Dec 7", or the week under
 *  way. */
const weekLabel = (week: PluginCommunity['growth'][number]) =>
  week.partial
    ? t('This week so far')
    : `${t('Week of')} ${date('monthDay', new Date(week.start), 'UTC')}`

/**
 * The catalogue's size at the end of each week, drawn as columns of square
 * cells in the theme's field colors, the hero's pixels: each week two cells
 * wide, its top cell lit, the latest at its crest. Pointing at a week reads
 * out below what was listed that week and the size it reached.
 */
function GrowthChart({ growth }: { growth: PluginCommunity['growth'] }) {
  const last = growth.length - 1
  const [at, setAt] = useState(last)
  const most = growth[last]?.total || 1
  const shown = growth[at] ?? growth[last]
  if (!shown) return null
  const first = growth[0]
  const longest = (texts: Array<string>) =>
    Math.max(...texts.map((text) => text.length))
  const widths = {
    label: longest(growth.map(weekLabel)),
    added: longest(growth.map((week) => `+${number(week.added)}`)),
    total: longest(growth.map((week) => number(week.total))),
  }
  return (
    <figure className="min-w-0">
      <div
        role="img"
        aria-label={`${t('Plugins in the catalogue, over time')}: ${number(first.total)} → ${number(growth[last].total)}`}
        className="grid gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${growth.length * WEEK_CELLS}, minmax(0, 1fr))`,
        }}
        onPointerLeave={() => setAt(last)}
      >
        {growth.flatMap((week, i) => {
          const filled = Math.max(1, Math.round((week.total / most) * ROWS))
          const pointed = i === at && at !== last
          return Array.from({ length: WEEK_CELLS }, (_, cell) => (
            <div
              key={`${week.start}-${cell}`}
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
          ))
        })}
      </div>
      <figcaption className={cn(meta, 'mt-3 flex justify-between gap-4')}>
        <span>{date('monthDay', new Date(first.start), 'UTC')}</span>
        {/* Each part padded to its longest across the weeks, in the mono
            face, so moving from week to week changes the digits and never
            shifts the words: Dec 7 and Dec 14 take the same room. */}
        <span className="text-right whitespace-pre text-text-secondary">
          {weekLabel(shown).padStart(widths.label)} ·{' '}
          <span className="text-text">
            {`+${number(shown.added)}`.padStart(widths.added)}
          </span>{' '}
          ·{' '}
          <span className="text-text">
            {number(shown.total).padStart(widths.total)}
          </span>{' '}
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
      <GrowthChart growth={community.growth} />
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
 *  has since left the catalogue. A card dimmed at the rail's edge isn't
 *  followed: a click brings it into view, as a click on a video does. */
function WinnerCard({
  contest,
  winner,
  plugin,
  clone,
  eager,
  onDimmedClick,
}: {
  contest: Contest
  winner: Winner
  plugin: PluginEntry | undefined
  clone: boolean
  /** Load the screenshot now: the rail is close and loops. */
  eager: boolean
  onDimmedClick: () => void
}) {
  // The maker's GitHub picture beside their name, as on the directory's
  // cards: the owner in the plugin's address. A plugin since gone from the
  // catalogue has none.
  const maker = plugin && !plugin.builtIn ? plugin.path.split('/')[0] : null
  return (
    <a
      href={plugin ? pluginHref(plugin) : `${contest.url}/${winner.slug}`}
      draggable={false}
      tabIndex={clone ? -1 : undefined}
      onClick={(event) => {
        const slide = event.currentTarget.closest('li')
        const lit = parseFloat(
          slide?.style.getPropertyValue('--rail-lit') || '1',
        )
        if (lit >= 1) return
        event.preventDefault()
        onDimmedClick()
      }}
      className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      {plugin?.thumb ? (
        <img
          src={plugin.thumb}
          alt=""
          width={720}
          height={405}
          loading={eager ? 'eager' : 'lazy'}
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
      <p className={cn(meta, 'mt-0.5 flex min-w-0 items-center gap-1.5')}>
        {maker ? (
          <img
            src={`https://avatars.githubusercontent.com/${encodeURIComponent(maker)}?s=28`}
            alt=""
            width={14}
            height={14}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            className="img-outlined size-3.5 shrink-0 bg-surface-2 object-cover"
          />
        ) : null}
        <span className="truncate">{winner.author}</span>
      </p>
      {plugin?.description ? (
        <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-text-secondary">
          {t(plugin.description)}
        </p>
      ) : null}
    </a>
  )
}

/** Three cards to a view on a wide window, as the gaming rail's. */
const PER_VIEW = 3

/**
 * The contests, one at a time: the heading, the switch with the arrows
 * across from it, then the winners on a rail, three to a view and round
 * and round as the gaming rail's games. Under the bar, the contest's facts
 * in one quiet line, and across from them its announcement here and its
 * results on the contest site. A contest whose winners all fit doesn't
 * loop, and its arrows and bar step aside while they do, keeping their
 * room so nothing moves. Remounted for each contest, so a switch starts it
 * at first place.
 */
function ContestRail({
  contest,
  plugins,
  paid,
  tabs,
}: {
  contest: Contest
  plugins: Map<string, PluginEntry>
  paid: number
  tabs: ReactNode
}) {
  const count = contest.winners.length
  const rail = useRail<HTMLOListElement>({
    count,
    align: 'start',
    loop: count > PER_VIEW,
  })
  const turn = (dir: 1 | -1) => {
    const to = rail.nearest() + dir
    rail.glideTo(rail.looping ? to : Math.max(0, Math.min(count - 1, to)))
  }
  const fits = !rail.looping && rail.atStart && rail.atEnd
  const post = NEWS_PATH.exec(contest.announcement)

  return (
    <div className="mt-16 lg:mt-20">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 sm:px-6">
        <div className="max-w-xl">
          <h3 className="text-xl font-semibold tracking-tight text-text">
            {t('Plugin contests')}
          </h3>
          <p className="mt-2 text-[15px] leading-relaxed text-text-secondary [text-wrap:pretty]">
            {t('Makers put their best plugins up for prize money.')}{' '}
            <span className="md:block">
              <span className="text-text">{money(paid)}</span>{' '}
              {t('paid out so far.')}
            </span>
          </p>
        </div>
      </div>

      <div className="mx-auto mt-6 flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {tabs}
        <div
          className={cn(
            'flex items-center gap-2 max-sm:hidden',
            fits && 'invisible',
          )}
        >
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Previous winners')}
            disabled={rail.atStart}
            onClick={() => turn(-1)}
          >
            <ChevronLeftIcon className="size-5 rtl:-scale-x-100" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('Next winners')}
            disabled={rail.atEnd}
            onClick={() => turn(1)}
          >
            <ChevronRightIcon className="size-5 rtl:-scale-x-100" />
          </Button>
        </div>
      </div>

      <ol
        ref={rail.scroller}
        {...rail.scrollerProps}
        aria-label={t(contest.title)}
        // A card's width and the gap, for the cards and for the loop's
        // first paint (RAIL_LEAD): gaps subtracted before dividing the
        // column into whole cards.
        className={cn(
          'rail-bare rail-column mt-6 flex cursor-grab snap-x snap-mandatory gap-(--rail-gap) overflow-x-auto select-none [--rail-card:85%] [--rail-gap:1.5rem] active:cursor-grabbing motion-reduce:scroll-auto sm:[--rail-card:calc((100%_-_1.5rem)/2)] lg:[--rail-card:calc((100%_-_4rem)/3)] lg:[--rail-gap:2rem]',
          RAIL_LEAD,
        )}
      >
        {rail
          .slides(contest.winners)
          .map(({ item: winner, pos, at, clone }) => (
            <li
              key={clone ? `${winner.slug}:${pos}` : winner.slug}
              data-slide={pos}
              // The copies a looping rail draws either side are for the eye.
              aria-hidden={clone || undefined}
              className={cn(
                'w-(--rail-card) shrink-0 snap-start',
                rail.measured &&
                  'opacity-[calc(0.4+0.6*var(--rail-lit,1))] brightness-[calc(0.75+0.25*var(--rail-lit,1))]',
                // Before the rail is measured, dim what the first view will:
                // one card in the column on phones, two on tablets, three wide.
                // Counted from the real first card: the copies before it, in
                // the bleed, are dimmed too.
                !rail.measured && [
                  (at < 0 || at >= 1) &&
                    'max-sm:opacity-40 max-sm:brightness-75',
                  (at < 0 || at >= 2) &&
                    'sm:max-lg:opacity-40 sm:max-lg:brightness-75',
                  (at < 0 || at >= 3) && 'lg:opacity-40 lg:brightness-75',
                ],
              )}
            >
              <WinnerCard
                contest={contest}
                winner={winner}
                plugin={plugins.get(winner.id)}
                clone={clone}
                eager={rail.near}
                onDimmedClick={() => rail.reveal(at)}
              />
            </li>
          ))}
      </ol>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div aria-hidden="true" className={cn(fits && 'invisible')}>
          <RailBar rail={rail} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-8">
          <p className={meta}>
            {t(contest.season)} ·{' '}
            {contest.votes ? (
              <>
                {number(contest.contestants ?? 0)} {t('plugins')} ·{' '}
                {number(contest.votes)} {t('votes')}
              </>
            ) : (
              t('picked by Omarchy Core')
            )}{' '}
            · {money(contest.pool)} {t('to the top')} {number(count)}
          </p>
          <div className="flex flex-wrap gap-x-6">
            {post ? (
              <Link
                to="/news/$year/$month/$slug/"
                params={{ year: post[1], month: post[2], slug: post[3] }}
                className={link}
              >
                {t('Read the announcement')}
                <ArrowRightIcon
                  className="rtl:-scale-x-100"
                  aria-hidden="true"
                />
              </Link>
            ) : null}
            <a href={contest.url} className={link}>
              {t('See the results')}
              <ArrowRightIcon className="rtl:-scale-x-100" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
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

  // The directory toolbar's switch (DirectoryToolbar's list and grid).
  const tabs = (
    <div
      role="group"
      aria-label={t('Plugin contests')}
      className={cn(
        directoryControlClass,
        'inline-flex divide-x divide-border-strong',
      )}
    >
      {contests.map((c, i) => (
        <button
          key={c.url}
          type="button"
          aria-pressed={i === shown}
          onClick={() => setShown(i)}
          className="relative flex items-center px-4 text-[13px] text-text-muted hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-surface-2 aria-pressed:text-[var(--t-nav-active,var(--t-brand))]"
        >
          {t(c.short)}
        </button>
      ))}
    </div>
  )

  return (
    <ContestRail
      key={contest.url}
      contest={contest}
      plugins={byId}
      paid={paid}
      tabs={tabs}
    />
  )
}
