import { t } from '@/i18n/site'
import { date } from '@/i18n/format'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { SectionActions, SectionHeading } from '@/components/SectionHeading'
import { MeetupCover } from '@/components/MeetupCover'
import { RailBar, useRail } from '@/components/Rail'
import { Button } from '@/components/ui/button'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import meetups from '@/data/meetups.json'
import { cn } from '@/lib/utils'

declare const __BUILT_AT__: number

/** A meetup that has started since the build: the meetups page's grey for
 *  past ones, lifted on hover. */
const ended =
  'opacity-70 grayscale transition-[filter,opacity] duration-200 ease-out group-hover:opacity-100 group-hover:grayscale-0'

export function MeetupShowcase({ action }: { action?: ReactNode }) {
  // The build decides which meetups the strip holds, so hydrating never adds
  // or drops a card. The visitor's own clock then greys out, in place, the
  // ones that have started since.
  const [now, setNow] = useState(__BUILT_AT__)
  useEffect(() => setNow(Date.now()), [])
  const upcoming = meetups.events
    .filter((event) => Date.parse(event.start) >= __BUILT_AT__)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, 15)

  const rail = useRail<HTMLUListElement>({
    count: upcoming.length,
    align: 'start',
  })
  // Every card is a fixed share of the column (the widths on the <li>
  // below): 42.5% on phones, so two fit, a third from sm, a quarter from lg.
  // Whether the row can scroll follows from the count alone, so CSS drops the
  // arrows, the scrollbar and the grab cursor wherever every card already
  // fits: right in the server-rendered page, and live as the window resizes.
  const n = upcoming.length
  const whenAllFit = (phone: string, tablet: string, desktop: string) =>
    cn(n <= 2 && phone, n <= 3 && tablet, n <= 4 && desktop)
  const fitHidden = whenAllFit('max-sm:hidden', 'sm:max-lg:hidden', 'lg:hidden')
  const fitStill = whenAllFit(
    'max-sm:cursor-auto max-sm:active:cursor-auto',
    'sm:max-lg:cursor-auto sm:max-lg:active:cursor-auto',
    'lg:cursor-auto lg:active:cursor-auto',
  )

  const turn = (dir: 1 | -1) => {
    const to = rail.nearest() + dir * rail.perView()
    rail.glideTo(Math.max(0, Math.min(upcoming.length - 1, to)))
  }

  const arrows = (
    <div className={cn('flex items-center gap-2', fitHidden)}>
      <Button
        variant="outline"
        size="icon"
        aria-label={t('Previous meetups')}
        disabled={rail.atStart}
        focusableWhenDisabled
        onClick={() => turn(-1)}
      >
        <ChevronLeftIcon className="size-5 rtl:-scale-x-100" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label={t('Next meetups')}
        disabled={rail.atEnd}
        focusableWhenDisabled
        onClick={() => turn(1)}
      >
        <ChevronRightIcon className="size-5 rtl:-scale-x-100" />
      </Button>
    </div>
  )

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          roomy
          anchor="meetups"
          title={t('Share the love of beautiful, fun & agentic Linux')}
          description={
            <>
              {t(
                'Get together with others who love computers as much as you do.',
              )}{' '}
              <span className="md:block">
                {t(
                  'Share plugins, present work, and help newcomers into the community.',
                )}
              </span>
            </>
          }
          action={
            <div className="flex flex-col items-end gap-3">
              {action}
              {arrows}
            </div>
          }
        />
      </div>

      <ul
        ref={rail.scroller}
        {...rail.scrollerProps}
        aria-label={t('Upcoming Omarchy meetups')}
        className={cn(
          'rail-bare rail-column mt-6 lg:mt-10 flex cursor-grab snap-x snap-mandatory gap-6 overflow-x-auto select-none active:cursor-grabbing motion-reduce:scroll-auto',
          fitStill,
        )}
      >
        {upcoming.map((event, i) => (
          <li
            key={event.id}
            data-slide={i}
            // Subtract gaps before dividing the content width into whole cards.
            className={cn(
              'w-[42.5%] shrink-0 snap-start sm:w-[calc((100%_-_3rem)/3)] lg:w-[calc((100%_-_4.5rem)/4)]',
              rail.measured &&
                'opacity-[calc(0.4+0.6*var(--rail-lit,1))] brightness-[calc(0.75+0.25*var(--rail-lit,1))]',
              // Before the rail is measured, dim what the first view will:
              // two cards in the column on phones, three on tablets, four wide.
              !rail.measured && [
                i >= 2 && 'max-sm:opacity-40 max-sm:brightness-75',
                i >= 3 && 'sm:max-lg:opacity-40 sm:max-lg:brightness-75',
                i >= 4 && 'lg:opacity-40 lg:brightness-75',
              ],
            )}
          >
            <a
              href={event.url}
              draggable={false}
              className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              {event.cover ? (
                <img
                  src={event.cover}
                  alt={event.title}
                  width={event.coverWidth}
                  height={event.coverHeight}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={cn(
                    'aspect-square w-full object-cover',
                    Date.parse(event.start) < now && ended,
                  )}
                />
              ) : (
                <div
                  className={cn(
                    'aspect-square w-full',
                    Date.parse(event.start) < now && ended,
                  )}
                >
                  <MeetupCover />
                </div>
              )}
              <p className="mt-3 font-mono text-xs text-text-muted">
                <time dateTime={event.start}>
                  {date(
                    'shortDate',
                    new Date(event.start),
                    event.timezone || 'UTC',
                  )}
                </time>
                {event.city ? ` · ${event.city}` : ''}
              </p>
              <h3 className="mt-1 line-clamp-2 text-lg font-medium text-text group-hover:text-brand">
                {event.title}
              </h3>
            </a>
          </li>
        ))}
      </ul>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <RailBar
          rail={rail}
          className={cn('mt-5 h-2 bg-border-subtle/50', fitHidden)}
        />
        <p className="mt-6 text-[15px] leading-relaxed text-text-secondary">
          {t("Don't see a meetup in your city?")}{' '}
          <a
            href="/meetups/"
            className="whitespace-nowrap underline decoration-border-strong underline-offset-4 hover:text-brand hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            {t('Start your own')}
          </a>
          .
        </p>
        <SectionActions>{action}</SectionActions>
      </div>
    </>
  )
}
