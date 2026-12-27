import { t } from '@/i18n/site'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLocation } from '@tanstack/react-router'
import { VolumeIcon, VolumeOffIcon } from '@/components/icons'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { MUSIC_EVENT, TRACK, loadMusic, music } from '@/lib/music'
import type { MusicState } from '@/lib/music'
import { cn } from '@/lib/utils'

/** The little meter's bars at rest, and the pixel steps each can climb. */
const METER_REST = [0.6, 1, 0.8, 0.4]
const METER_STEPS = 5
const barHeight = (level: number) =>
  Math.max(1, Math.round(level * METER_STEPS)) * 2

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Calls `tick` every frame while `el` is on screen, below the first `top` px
 *  of it. Returns the stop. */
function whileSeen(el: Element, tick: () => void, top = 0) {
  let frame = 0
  const loop = () => {
    frame = requestAnimationFrame(loop)
    tick()
  }
  const watch = new IntersectionObserver(
    (entries) => {
      cancelAnimationFrame(frame)
      if (entries.at(-1)!.isIntersecting) loop()
    },
    { rootMargin: `-${top}px 0px 0px` },
  )
  watch.observe(el)
  return () => {
    cancelAnimationFrame(frame)
    watch.disconnect()
  }
}

/** Where the card is: in sight, scrolled away behind the navbar, or nowhere,
 *  as the window has no room for it. */
let cardPlace: 'here' | 'away' | 'none' = 'here'
const cardListeners = new Set<() => void>()
export const useCardPlace = () =>
  useSyncExternalStore(
    (listener) => {
      cardListeners.add(listener)
      return () => cardListeners.delete(listener)
    },
    () => cardPlace,
    () => 'here' as const,
  )

/** The little meter, moving with the track while it's on screen. With reduced
 *  motion it stays at rest. */
function Meter({ className }: { className: string }) {
  const meter = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const levels = new Float32Array(METER_REST.length)
    const smoothed = Float32Array.from(METER_REST)
    const bars = meter.current!.children as HTMLCollectionOf<HTMLElement>
    return whileSeen(meter.current!, () => {
      music.meter(levels)
      for (let i = 0; i < bars.length; i++) {
        const rise = levels[i] > smoothed[i]
        smoothed[i] += (levels[i] - smoothed[i]) * (rise ? 0.7 : 0.2)
        bars[i].style.height = `${barHeight(smoothed[i])}px`
      }
    })
  }, [])
  return (
    <span
      ref={meter}
      aria-hidden="true"
      className={cn('flex w-[18px] shrink-0 gap-[2px]', className)}
      style={{ height: METER_STEPS * 2 + 2 }}
    >
      {METER_REST.map((level, i) => (
        <span
          key={i}
          className="block w-[3px] shrink-0 bg-brand"
          style={{ height: barHeight(level) }}
        />
      ))}
    </span>
  )
}

/** What the sound is doing, kept in step with the track, and whether this
 *  page shows a control at all: always on the home page, elsewhere only once
 *  the sound has been touched. */
function useMusicState(path = '/') {
  const { pathname } = useLocation({ serverPath: path })
  const home = pathname === '/'
  // Starts from what the sound is doing now, not from "muted": the
  // control can be mounted fresh while the sound is already on.
  const [state, setState] = useState<MusicState>(() => music.state)
  useEffect(() => {
    const onState = (event: Event) =>
      setState((event as CustomEvent<MusicState>).detail)
    window.addEventListener(MUSIC_EVENT, onState)
    if (home) void loadMusic()
    return () => window.removeEventListener(MUSIC_EVENT, onState)
  }, [home])

  return {
    state,
    home,
    /** The manual's lists take the window's corners. */
    corner: !home && !pathname.startsWith('/manual/'),
    on: state === 'playing' || state === 'loading',
    shown: home || music.touched,
    untouched: !music.touched,
  }
}

export function MusicMenuControl({ path }: { path: string }) {
  const { state, on, shown } = useMusicState(path)
  if (!shown) return null
  const title = TRACK.title.replace(/ \(.*\)$/, '')
  return (
    <button
      type="button"
      onClick={() => music.toggle()}
      data-no-stamp
      className="flex h-[47px] w-full items-center gap-2.5 text-left text-[15px] text-text-secondary touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {on ? (
        <VolumeIcon className="size-5 shrink-0" />
      ) : (
        <VolumeOffIcon className="size-5 shrink-0" />
      )}
      <span className="relative flex h-full min-w-0 flex-1 items-center leading-tight">
        <span
          className={
            'motion-reduce:transition-none ' +
            (on
              ? '-translate-y-3 transition-transform duration-200 ease-in-out'
              : 'translate-y-0 transition-transform duration-150 ease-in')
          }
        >
          {state === 'failed'
            ? t('Sound unavailable')
            : on
              ? t('Sound on')
              : t('Sound off')}
        </span>
        <span
          aria-hidden={!on}
          className={
            'absolute inset-x-0 top-[27px] flex items-center gap-1.5 text-[12px] leading-tight motion-reduce:transition-none ' +
            (on
              ? 'translate-y-0 opacity-100 blur-none [transition:translate_200ms_ease-in-out,opacity_200ms_ease-in,filter_200ms_ease-in]'
              : '-translate-y-2 opacity-0 blur-[2px] [transition:translate_150ms_ease-in,opacity_150ms_ease-out,filter_150ms_ease-out]')
          }
        >
          <img
            src={TRACK.art}
            alt=""
            width={18}
            height={18}
            className="size-[18px] shrink-0 object-cover"
          />
          <span className="min-w-0 truncate font-sans text-text">
            {TRACK.artist} - {title}
          </span>
        </span>
      </span>
      <Meter
        className={cn(
          'items-end transition-opacity duration-200 ease-in-out motion-reduce:transition-none',
          !on && 'opacity-0',
        )}
      />
    </button>
  )
}

/** The player in the navbar, for when the card isn't in sight: the cover,
 *  which is the button, the meter and the progress line. */
export function MusicBarControl({ path }: { path: string }) {
  const { state, on, shown, untouched } = useMusicState(path)
  const card = useCardPlace()
  const button = useRef<HTMLButtonElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const here = shown && (card === 'none' || (card === 'away' && !untouched))
  useEffect(() => {
    if (!here) return
    return whileSeen(button.current!, () => {
      line.current!.style.transform = `scaleX(${music.progress})`
    })
  }, [here])
  if (!here) return null
  const Icon = on ? VolumeIcon : VolumeOffIcon
  return (
    <Tooltip>
      <TooltipTrigger
        ref={button}
        data-no-stamp
        data-nav-player
        onClick={() => music.toggle()}
        aria-label={on ? t('Turn the sound off') : t('Turn the sound on')}
        className={cn(
          'group/music relative flex h-8 touch-manipulation items-stretch border border-border-subtle bg-bg/85 transition-colors duration-150 ease-out before:absolute before:-inset-1.5 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxc)*6)]',
          // A phone's menu has it until then.
          untouched && 'max-md:hidden',
          // On a tablet, as close to the icons as they are to each other.
          'md:max-lg:-me-1.5',
        )}
      >
        <span
          className="aspect-square bg-cover bg-center text-white"
          style={{ backgroundImage: `url(${TRACK.art})` }}
        >
          <span
            className={cn(
              'flex size-full items-center justify-center bg-black/45 transition-opacity duration-150 ease-out',
              on && 'opacity-0 group-hover/music:opacity-100',
            )}
          >
            <Icon className="size-4" />
          </span>
        </span>
        {/* A tablet's bar has no room for it in every language. */}
        <Meter className="mx-1.5 items-center self-center md:max-lg:hidden" />
        <span
          ref={line}
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-brand"
          style={{ transform: 'scaleX(0)' }}
        />
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={10}>
        {state === 'failed'
          ? t('The sound could not start')
          : `${TRACK.title.replace(/ \(.*\)$/, '')} – ${TRACK.artist}`}
      </TooltipContent>
    </Tooltip>
  )
}

/** The card. At home it's part of the hero and scrolls away with it, behind
 *  the navbar. On other pages it's in the corner of a window so wide that their 72rem column never
 *  passes under it. */
export function MusicControl({ path = '/' }: { path?: string }) {
  const { state, home, corner, on, shown, untouched } = useMusicState(path)

  // The progress line and the readout are driven straight from the track each
  // frame, outside React, so the card never re-renders for them. While a hand
  // is on the range, the range leads and the track follows; otherwise the
  // track leads.
  const card = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const range = useRef<HTMLInputElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const scrubbing = useRef(false)
  const show = (at: number) => {
    line.current!.style.transform = `scaleX(${at})`
    const time = `${clock(at * music.duration)} / ${clock(music.duration)}`
    if (time === readout.current!.textContent) return
    readout.current!.textContent = time
    range.current!.setAttribute('aria-valuetext', time)
  }
  useEffect(() => {
    if (!shown) return
    const tick = () => {
      if (scrubbing.current) return
      range.current!.value = String(music.progress * 1000)
      show(music.progress)
    }
    const el = card.current!
    const bar = document.querySelector('header')!
    let top = 0
    let height = 0
    // The bar is transparent over the hero. Clip the card as it passes behind
    // the labels and hand off at the last pixel, in either direction.
    const place = () => {
      const cut = home ? window.scrollY - top : 0
      // A navbar hit area can reach a pixel below its edge.
      const away = cut >= height - 1
      const next = !height ? 'none' : away ? 'away' : 'here'
      const inset = away ? height : cut
      el.style.clipPath = inset > 0 ? `inset(${inset}px 0 0)` : ''
      if (next === cardPlace) return
      el.inert = next === 'away'
      cardPlace = next
      for (const listener of cardListeners) listener()
    }
    const measure = () => {
      const box = el.getBoundingClientRect()
      top = box.top + window.scrollY - bar.getBoundingClientRect().bottom
      height = box.height
      place()
    }
    let stop = () => {}
    const sizes = new ResizeObserver(() => {
      measure()
      stop()
      stop = whileSeen(el, tick, bar.clientHeight)
    })
    sizes.observe(bar)
    sizes.observe(el)
    window.addEventListener('resize', measure)
    if (home) window.addEventListener('scroll', place)
    measure()
    return () => {
      sizes.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', place)
      el.style.clipPath = ''
      el.inert = false
      stop()
    }
  }, [shown, home])

  /** The range moved, by hand or key: show it at once, and go there. */
  const onScrub = (value: number) => {
    show(value / 1000)
    music.seek((value / 1000) * music.duration)
  }

  if (!shown) return null
  const title = TRACK.title.replace(/ \(.*\)$/, '')

  return (
    <div
      ref={card}
      data-hero-quiet
      data-no-stamp
      // All of it turns the sound on and off. The cover stays the one button,
      // for the keyboard, and the seek line keeps its own clicks.
      onClick={(event) => {
        if (!(event.target as Element).closest('button, input')) music.toggle()
      }}
      className={cn(
        'group/card pointer-events-auto z-20 hidden h-[max(var(--pxr-fit)*5,round(up,3rem,var(--pxr-fit)))] w-[round(up,15rem,var(--pxc-fit))] cursor-pointer items-stretch border border-border-subtle bg-bg/85 transition-colors duration-150 ease-out select-none supports-backdrop-filter:backdrop-blur-sm hover:border-border-strong max-md:in-data-[nav-menu=open]:hidden!',
        // Two cells from the hero's edges; half a row or more is one.
        home &&
          'absolute bottom-[calc(100svh-round(100svh,var(--pxr-fit))+var(--pxr-fit)*2)] left-[calc(var(--pxc-fit)*2)] music-card:flex',
        corner && 'fixed bottom-5 left-5 min-[106rem]:flex',
      )}
    >
      <button
        type="button"
        onClick={() => music.toggle()}
        aria-label={on ? t('Turn the sound off') : t('Turn the sound on')}
        title={on ? t('Sound off') : t('Sound on')}
        className="relative aspect-square shrink-0 self-stretch border-r border-border-subtle bg-cover bg-center text-white touch-manipulation focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        style={{ backgroundImage: `url(${TRACK.art})` }}
      >
        {untouched ? (
          <span
            aria-hidden="true"
            className="music-ring pointer-events-none absolute -inset-px border border-brand"
          />
        ) : null}
        <span
          className={
            'absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity duration-150 ease-out ' +
            (on
              ? 'opacity-0 group-hover/card:opacity-100 group-has-[:focus-visible]/card:opacity-100 pointer-coarse:opacity-100'
              : 'opacity-100')
          }
        >
          {on ? (
            <VolumeIcon className="size-[18px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]" />
          ) : (
            <VolumeOffIcon className="size-[18px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]" />
          )}
        </span>
      </button>
      {/* From the cover's edge, so the line starts beside it, not under it. */}
      <span className="relative flex flex-1 items-center gap-2.5 px-2.5">
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="font-sans text-[13px] font-medium text-text">
            {state === 'failed' ? t('The sound could not start') : title}
          </span>
          <span
            className={cn(
              'relative mt-0.5 font-mono text-[13px] whitespace-nowrap text-text-secondary',
              state === 'failed' && 'hidden',
            )}
          >
            <span
              className={cn(
                'transition-opacity duration-150 ease-out group-has-[input:hover]/card:opacity-0 group-has-[input:focus-visible]/card:opacity-0 group-has-[input:active]/card:opacity-0',
                untouched && 'text-brand',
              )}
            >
              {untouched ? t('Turn the sound on') : TRACK.artist}
            </span>
            <span
              ref={readout}
              aria-hidden="true"
              className="absolute inset-0 opacity-0 transition-opacity duration-150 ease-out group-has-[input:hover]/card:opacity-100 group-has-[input:focus-visible]/card:opacity-100 group-has-[input:active]/card:opacity-100"
            />
          </span>
        </span>
        <Meter className="items-center" />
        {/* Progress and seeking, over the card's bottom border. The painted
            line is the span; the range on top of it is the control, with a hit
            area a good deal taller than the line it draws and no handle of
            its own: the end of the line is the handle. */}
        <span
          ref={line}
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-[2px] origin-left bg-brand transition-[height] duration-150 ease-out group-hover/card:h-[4px] group-has-[:focus-visible]/card:h-[4px]"
          style={{ transform: 'scaleX(0)' }}
        />
        <input
          ref={range}
          type="range"
          dir="ltr"
          min={0}
          max={1000}
          step={5}
          defaultValue={0}
          aria-label={t('Position in the track')}
          onPointerDown={() => {
            scrubbing.current = true
          }}
          onPointerUp={() => {
            scrubbing.current = false
          }}
          onPointerCancel={() => {
            scrubbing.current = false
          }}
          // Out of sight it isn't kept up to date, and a key moves it from
          // where it is.
          onKeyDown={(event) => {
            event.currentTarget.value = String(music.progress * 1000)
          }}
          onInput={(event) => onScrub(Number(event.currentTarget.value))}
          className="music-seek absolute inset-x-0 -bottom-[6px] h-[14px] w-full cursor-pointer touch-none appearance-none bg-transparent focus-visible:outline-none"
        />
      </span>
    </div>
  )
}
