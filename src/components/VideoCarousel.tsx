import { t } from '@/i18n/site'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon } from '@/components/icons'
import { OmarchyMark } from '@/components/Brand'
import { Button } from '@/components/ui/button'
import { RAIL_LEAD, RailBar, useRail } from '@/components/Rail'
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

  // Looping, -1 and `videos.length` are the copies either side, so the rail
  // goes the short way round.
  const goTo = (i: number) =>
    glideTo(rail.looping ? i : (i + videos.length) % videos.length)
  // The arrows, pressed again while the rail is still on a copy, go on from
  // there rather than all the way back to the slide it stands in for.
  const turn = (dir: 1 | -1) => {
    const to = index + dir
    const rounds = Math.round((rail.nearest() - to) / videos.length)
    goTo(to + rounds * videos.length)
  }

  // The play button is replaced by the player. When the button had focus,
  // focus follows into the player rather than dropping to the page, where a
  // screen reader goes quiet and the next Tab starts from the top.
  const focusPlayer = useRef(false)
  useEffect(() => {
    if (!playing || !focusPlayer.current) return
    focusPlayer.current = false
    document
      .querySelector<HTMLIFrameElement>(`iframe[data-player="${playing}"]`)
      ?.focus()
  }, [playing])

  // Leaving a slide silences it, however you left.
  useEffect(() => {
    setPlaying((current) =>
      current && current !== videos[index]?.id ? null : current,
    )
  }, [index, videos])

  // On a phone the slide in view is a real player, so one tap plays it: a
  // tap on a thumbnail can't start a YouTube player on iOS. Only that slide,
  // and only once the carousel is close. A player on every slide from page
  // load cost a phone about 7.6 MB from YouTube before anyone scrolled down.
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = rail.scroller.current
    if (!narrow || !el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setNear(true)
        io.disconnect()
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [narrow, rail.scroller])

  const arrows = (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label={t('Previous video')}
        onClick={() => turn(-1)}
      >
        <ChevronLeftIcon className="size-5 rtl:-scale-x-100" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label={t('Next video')}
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
        // A slide's width and the gap, for the slides and for the loop's
        // first paint (RAIL_LEAD).
        className={cn(
          'rail-bare rail-column mt-6 lg:mt-10 flex cursor-grab snap-x snap-mandatory gap-(--rail-gap) overflow-x-auto select-none [--rail-card:100%] [--rail-gap:1rem] active:cursor-grabbing motion-reduce:scroll-auto',
          RAIL_LEAD,
        )}
        aria-roledescription="carousel"
        aria-label={title}
      >
        {rail.slides(videos).map(({ item: video, i, at, pos, clone }) => (
          <div
            key={clone ? `${video.id}:${pos}` : video.id}
            // Lit by how much of it is in the column, as the gaming rail's
            // cards are: a copy and the real slide it stands in for always
            // look the same, so the loop never shows its seam.
            className={cn(
              'w-(--rail-card) shrink-0 snap-center',
              rail.measured
                ? 'opacity-[calc(0.4+0.6*var(--rail-lit,1))] brightness-[calc(0.75+0.25*var(--rail-lit,1))]'
                : at !== index && 'opacity-40 brightness-75',
            )}
            data-slide={pos}
            aria-hidden={clone || undefined}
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
            (playing === video.id || (narrow && near && i === index)) ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.id}?${new URLSearchParams(
                  {
                    ...(video.start ? { start: String(video.start) } : {}),
                    ...(playing === video.id ? { autoplay: '1' } : {}),
                  },
                )}`}
                title={t('{title} by {channel}', video)}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                data-player={video.id}
                loading="lazy"
                className="img-outlined aspect-video w-full"
              />
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  if (i !== index || clone) return goTo(at)
                  focusPlayer.current =
                    document.activeElement === event.currentTarget
                  setPlaying(video.id)
                }}
                tabIndex={clone ? -1 : undefined}
                className="group relative block w-full cursor-grab text-left active:cursor-grabbing"
                aria-label={
                  i === index
                    ? t('Play: {title} by {channel}', video)
                    : t('Show: {title} by {channel}', video)
                }
                // The player replaces a phone's thumbnail as it gets focus.
                {...(narrow && { tabIndex: -1 })}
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
