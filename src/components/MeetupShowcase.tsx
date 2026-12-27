import { t } from '@/i18n/site'
import { date } from '@/i18n/format'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { SectionActions, SectionHeading } from '@/components/SectionHeading'
import { MeetupCover } from '@/components/MeetupCover'
import { RailArrows, RailBar, useRail } from '@/components/Rail'
import type meetups from '@/data/meetups.json'
import { cn } from '@/lib/utils'

const ended =
  'opacity-70 grayscale transition-[filter,opacity] duration-200 ease-out group-hover:opacity-100 group-hover:grayscale-0'

export function MeetupShowcase({
  action,
  upcoming,
  builtAt,
}: {
  action?: ReactNode
  upcoming: typeof meetups.events
  builtAt: number
}) {
  const [now, setNow] = useState(builtAt)
  useEffect(() => setNow(Date.now()), [])

  const rail = useRail<HTMLUListElement>({
    count: upcoming.length,
    align: 'start',
  })
  // Where every card fits (two on phones, three from sm, four from lg) there's
  // nothing to scroll.
  const n = upcoming.length
  const hiddenWhenAllFit = cn(
    n <= 2 && 'max-sm:hidden',
    n <= 3 && 'sm:max-lg:hidden',
    n <= 4 && 'lg:hidden',
  )
  const arrows = (
    <RailArrows
      rail={rail}
      previous={t('Previous meetups')}
      next={t('Next meetups')}
      className={hiddenWhenAllFit}
    />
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
        className="rail-bare rail-column mt-6 lg:mt-10 flex cursor-grab snap-x snap-mandatory gap-6 overflow-x-auto select-none active:cursor-grabbing motion-reduce:scroll-auto"
      >
        {upcoming.map((event, i) => (
          <li
            key={event.id}
            // Subtract gaps before dividing the content width into whole cards.
            className={cn(
              'w-[42.5%] shrink-0 snap-start sm:w-[calc((100%_-_3rem)/3)] lg:w-[calc((100%_-_4.5rem)/4)]',
              rail.lighting(i, 2, 3, 4),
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
        <div className={hiddenWhenAllFit}>
          <RailBar rail={rail} />
        </div>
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
