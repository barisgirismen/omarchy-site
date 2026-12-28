import { t } from '@/i18n/site'
import { date, number } from '@/i18n/format'
import { Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { avatarUrl } from '@/components/MakerAvatar'
import { RAIL_LEAD, RailArrows, RailBar, useRail } from '@/components/Rail'
import { directoryControlClass } from '@/components/DirectoryToolbar'
import { ArrowRightIcon } from '@/components/icons'
import contestsData from '@/data/contests.json'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginCard } from '@/lib/plugin-catalogue'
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
/** How wide each week's column is, in cells. */
const WEEK_CELLS = 2

const weekLabel = (week: PluginCommunity['growth'][number]) =>
  week.partial
    ? t('This week so far')
    : `${t('Week of')} ${date('monthDay', new Date(week.start), 'UTC')}`

/** The catalog's size at the end of each week, in the hero's pixels. Pointing
 *  at a week reads it out below. */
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
        role="slider"
        tabIndex={0}
        aria-label={t('Plugins in the catalogue, over time')}
        aria-valuemin={1}
        aria-valuemax={growth.length}
        aria-valuenow={at + 1}
        aria-valuetext={`${weekLabel(shown)} · +${number(shown.added)} · ${number(shown.total)} ${t('plugins')}`}
        onKeyDown={(event) => {
          const forward = document.dir === 'rtl' ? -1 : 1
          const next = {
            Home: 0,
            End: last,
            ArrowLeft: at - forward,
            ArrowRight: at + forward,
            ArrowUp: at + 1,
            ArrowDown: at - 1,
          }[event.key]
          if (next === undefined) return
          event.preventDefault()
          setAt(Math.max(0, Math.min(last, next)))
        }}
        onBlur={() => setAt(last)}
        className="grid gap-[2px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        style={{
          gridTemplateColumns: `repeat(${growth.length * WEEK_CELLS}, minmax(0, 1fr))`,
        }}
        onPointerLeave={(event) => {
          if (event.currentTarget !== document.activeElement) setAt(last)
        }}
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
      <figcaption
        className={cn(
          meta,
          'mt-3 flex flex-wrap justify-between gap-x-3 gap-y-1',
        )}
      >
        <span>{date('monthDay', new Date(first.start), 'UTC')}</span>
        {/* Each part is padded to its longest, so nothing shifts from week to
            week. */}
        <span className="ms-auto text-end whitespace-pre-wrap text-text-secondary">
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

/** A winner that has left the catalog links to its result on the contest's
 *  site. One dimmed at the rail's edge is brought into view instead. */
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
  plugin?: PluginCard
  clone: boolean
  eager: boolean
  onDimmedClick: () => void
}) {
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
        {plugin?.author ? (
          <img
            src={avatarUrl(plugin.author, 28)}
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

/** As many as show at once on a wide window. A contest with no more doesn't
 *  loop, and its arrows and bar keep their room, so nothing moves. */
const PER_VIEW = 3

function ContestRail({
  contest,
  plugins,
  paid,
  tabs,
}: {
  contest: Contest
  plugins: Record<string, PluginCard>
  paid: number
  tabs: ReactNode
}) {
  const count = contest.winners.length
  const rail = useRail<HTMLOListElement>({
    count,
    align: 'start',
    loop: count > PER_VIEW,
  })
  const fits = !rail.looping && rail.atStart && rail.atEnd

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
        <RailArrows
          rail={rail}
          previous={t('Previous winners')}
          next={t('Next winners')}
          className={cn('max-sm:hidden', fits && 'invisible')}
        />
      </div>

      <ol
        ref={rail.scroller}
        {...rail.scrollerProps}
        aria-label={t(contest.title)}
        className={cn(
          'rail-bare rail-column mt-6 flex cursor-grab snap-x snap-mandatory gap-(--rail-gap) overflow-x-auto select-none [--rail-card:85%] [--rail-gap:1.5rem] active:cursor-grabbing motion-reduce:scroll-auto sm:[--rail-card:calc((100%_-_1.5rem)/2)] lg:[--rail-card:calc((100%_-_4rem)/3)] lg:[--rail-gap:2rem]',
          RAIL_LEAD,
        )}
      >
        {rail.slides(contest.winners).map(({ item: winner, at, clone }) => (
          <li
            key={at}
            aria-hidden={clone || undefined}
            className={cn(
              'w-(--rail-card) shrink-0 snap-start',
              rail.lighting(at, 1, 2, 3),
            )}
          >
            <WinnerCard
              contest={contest}
              winner={winner}
              plugin={plugins[winner.id]}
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
            <Link to={contest.announcement} className={link}>
              {t('Read the announcement')}
              <ArrowRightIcon className="rtl:-scale-x-100" />
            </Link>
            <a href={contest.url} className={link}>
              {t('See the results')}
              <ArrowRightIcon className="rtl:-scale-x-100" />
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

/** The plugin contests: a switch between them over one rail of winners. */
export function PluginContests({
  plugins,
}: {
  /** The winners still in the catalog, by id. */
  plugins: Record<string, PluginCard>
}) {
  const { contests } = contestsData
  const [shown, setShown] = useState(0)
  const switcher = useRef<HTMLDivElement>(null)
  const contest = contests[shown]
  const paid = contests.reduce((sum, c) => sum + c.pool, 0)

  const tabs = (
    <div
      ref={switcher}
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
          onClick={(event) => {
            setShown(i)
            // The new contest remounts the rail, including its buttons.
            if (!event.detail)
              requestAnimationFrame(() =>
                switcher.current
                  ?.querySelectorAll('button')
                  [i]?.focus({ preventScroll: true }),
              )
          }}
          className="relative flex items-center px-4 text-[13px] text-text-muted hover:text-text focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-surface-2 aria-pressed:text-(--brand-text)"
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
      plugins={plugins}
      paid={paid}
      tabs={tabs}
    />
  )
}
