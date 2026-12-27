import { t } from '@/i18n/site'
import { useEffect, useState } from 'react'
import { PlayIcon } from '@/components/icons'
import { OmarchyMark } from '@/components/Brand'
import { RAIL_LEAD, RailArrows, RailBar, useRail } from '@/components/Rail'
import { SectionActions, SectionHeading } from '@/components/SectionHeading'
import { cn } from '@/lib/utils'
import { useIsNarrow } from '@/lib/use-media-query'

export type CarouselVideo = {
  id: string
  title: string
  channel: string
  thumb: string
  start?: number
}

const focusPlayer = (player: HTMLIFrameElement | null) =>
  player?.focus({ preventScroll: true })

export function VideoCarousel({
  title,
  description,
  videos,
  level = 2,
  anchor,
}: {
  title: string
  description?: string
  videos: readonly CarouselVideo[]
  level?: 2 | 3
  anchor?: string
}) {
  const narrow = useIsNarrow()
  const rail = useRail({ count: videos.length, align: 'center', loop: true })
  const { index, glideTo } = rail
  const [playing, setPlaying] = useState<string | null>(null)

  // Leaving a slide silences it, however you left.
  useEffect(() => {
    setPlaying((current) =>
      current && current !== videos[index]?.id ? null : current,
    )
  }, [index, videos])

  const arrows = (
    <RailArrows
      rail={rail}
      previous={t('Previous video')}
      next={t('Next video')}
    />
  )
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          anchor={anchor}
          title={title}
          description={description}
          level={level}
          action={arrows}
        />
      </div>

      <div
        ref={rail.scroller}
        {...rail.scrollerProps}
        className={cn(
          'rail-bare rail-column mt-6 lg:mt-10 flex cursor-grab snap-x snap-mandatory gap-(--rail-gap) overflow-x-auto select-none [--rail-card:100%] [--rail-gap:1rem] active:cursor-grabbing motion-reduce:scroll-auto',
          RAIL_LEAD,
        )}
        role="group"
        aria-roledescription="carousel"
        aria-label={title}
      >
        {rail.slides(videos).map(({ item: video, i, at, clone }) => (
          <div
            key={at}
            className={cn(
              'w-(--rail-card) shrink-0 snap-center',
              rail.lighting(at, 1, 1, 1),
            )}
            aria-hidden={clone || undefined}
            role="group"
            aria-roledescription={clone ? undefined : 'slide'}
            aria-label={
              clone
                ? undefined
                : t('{position} of {count}: {title}', {
                    position: i + 1,
                    count: videos.length,
                    title: video.title,
                  })
            }
          >
            {!clone &&
            (playing === video.id || (narrow && rail.near && i === index)) ? (
              <iframe
                ref={playing === video.id ? focusPlayer : undefined}
                src={`https://www.youtube-nocookie.com/embed/${video.id}?${new URLSearchParams(
                  {
                    ...(video.start ? { start: String(video.start) } : {}),
                    ...(playing === video.id ? { autoplay: '1' } : {}),
                  },
                )}`}
                title={t('{title} by {channel}', video)}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                loading="lazy"
                className="img-outlined aspect-video w-full"
              />
            ) : (
              <button
                type="button"
                onClick={() =>
                  i === index && !clone ? setPlaying(video.id) : glideTo(at)
                }
                tabIndex={clone || narrow ? -1 : undefined}
                onMouseDown={
                  clone ? (event) => event.preventDefault() : undefined
                }
                className="group relative block w-full cursor-grab text-left active:cursor-grabbing"
                aria-label={
                  i === index
                    ? t('Play: {title} by {channel}', video)
                    : t('Show: {title} by {channel}', video)
                }
              >
                <img
                  src={video.thumb}
                  alt=""
                  width={1280}
                  height={720}
                  loading={rail.near ? 'eager' : 'lazy'}
                  fetchPriority="low"
                  decoding="async"
                  draggable={false}
                  className="img-outlined aspect-video w-full object-cover"
                />
                {i === index ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <span className="relative flex size-[75px] cursor-pointer items-center justify-center text-brand drop-shadow-[0_1px_6px_rgb(0_0_0/0.7)] transition-opacity duration-200 ease-out [@media(hover:hover)]:opacity-60 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100">
                      <OmarchyMark className="absolute inset-0 size-full" />
                      <PlayIcon className="relative size-[25px]" />
                    </span>
                  </span>
                ) : null}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pt-12">
                  <span className="block font-sans text-base font-medium text-white">
                    {video.title}
                  </span>
                  <span className="mt-0.5 block font-mono text-[13px] text-white/70">
                    {video.channel}
                  </span>
                </span>
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <RailBar rail={rail} />
        <SectionActions>{arrows}</SectionActions>
      </div>
    </>
  )
}
