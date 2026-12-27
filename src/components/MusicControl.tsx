import { t } from '@/i18n/site'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from '@tanstack/react-router'
import { VolumeIcon, VolumeOffIcon } from '@/components/icons'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { MUSIC_EVENT, TRACK, loadMusic, music } from '@/lib/music'
import type { MusicState } from '@/lib/music'
import { musicFitScript } from '@/lib/pixel-grid'
import { onPlayerLook, placePlayer, watchPlayer } from '@/lib/player-place'
import { cn } from '@/lib/utils'

/** Bars in the little meter, and the pixel steps each can climb. */
const METER_BARS = 4
const METER_STEPS = 5

/**
 * The meter's bars are drawn at their full height and scaled down to their
 * level, so the meter moves by transform alone. With reduced motion asked
 * for, they hold one still shape instead of dancing. The levels are smoothed
 * every frame, but a bar is only written when it lands on another step.
 */
const STILL_STEPS = [3, 5, 4, 2]
const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
function drawBars(
  bars: Array<HTMLSpanElement | null>,
  levels: Float32Array,
  smoothed: Float32Array,
  drawn: Uint8Array,
) {
  const still = stillMotion()
  for (let i = 0; i < METER_BARS; i++) {
    const rise = levels[i] > smoothed[i]
    smoothed[i] += (levels[i] - smoothed[i]) * (rise ? 0.7 : 0.2)
    const steps = still
      ? STILL_STEPS[i % STILL_STEPS.length]
      : Math.max(1, Math.round(smoothed[i] * METER_STEPS))
    const bar = bars[i]
    if (!bar || steps === drawn[i]) continue
    drawn[i] = steps
    bar.style.transform = `scaleY(${steps / METER_STEPS})`
  }
}

/** Calls `tick` every frame while `el` is on screen (not scrolled away, nor
 *  hidden by the styles) and the tab can be seen; `fresh` is after a rest.
 *  Returns the stop. */
function frameLoop(el: Element, tick: (fresh?: boolean) => void) {
  let frame = 0
  let seen = true
  const loop = () => {
    frame = requestAnimationFrame(loop)
    tick()
  }
  const sync = () => {
    cancelAnimationFrame(frame)
    if (seen && !document.hidden) frame = requestAnimationFrame(loop)
  }
  const watch = new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting
    sync()
  })
  sync()
  watch.observe(el)
  // The observer only hears of it once it has been painted, so what comes
  // back is brought up to date here first.
  const stopLooking = onPlayerLook(() => {
    if (!seen) tick(true)
  })
  document.addEventListener('visibilitychange', sync)
  return () => {
    cancelAnimationFrame(frame)
    watch.disconnect()
    stopLooking()
    document.removeEventListener('visibilitychange', sync)
  }
}

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** What the sound is doing, kept in step with the track, and whether this
 *  page shows a control at all: always on the home page, elsewhere only once
 *  the sound has been touched. */
function useMusicState(path = '/') {
  const home = useLocation({
    serverPath: path,
    select: (at) => at.pathname === '/',
  })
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
    on: state === 'playing' || state === 'loading',
    shown: home || music.touched,
    untouched: !music.touched,
  }
}

export function MusicMenuControl({
  open,
  path,
}: {
  open: boolean
  path: string
}) {
  const { state, on, shown } = useMusicState(path)
  const bars = useRef<Array<HTMLSpanElement | null>>([])
  useEffect(() => {
    const meter = bars.current[0]
    if (!open || !on || !meter) return
    const levels = new Float32Array(METER_BARS)
    const shownLevels = new Float32Array(METER_BARS)
    const drawn = new Uint8Array(METER_BARS)
    return frameLoop(meter, () => {
      music.meter(levels)
      drawBars(bars.current, levels, shownLevels, drawn)
    })
  }, [open, on])
  if (!shown) return null
  const title = TRACK.title.replace(/ \(.*\)$/, '')
  return (
    <button
      type="button"
      onClick={() => music.toggle()}
      data-no-stamp
      className="flex h-[47px] w-full items-center gap-2.5 text-left text-[15px] text-text-secondary touch-manipulation select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
              ? '-translate-y-3 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]'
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
              ? 'translate-y-0 opacity-100 blur-none [transition:translate_200ms_cubic-bezier(0.23,1,0.32,1),opacity_200ms_cubic-bezier(0.23,1,0.32,1),filter_200ms_cubic-bezier(0.23,1,0.32,1)]'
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
      <span
        aria-hidden="true"
        className={
          'flex w-[18px] shrink-0 items-end gap-[2px] motion-reduce:transition-none ' +
          (on
            ? 'opacity-100 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]'
            : 'opacity-0 transition-opacity duration-150 ease-in')
        }
        style={{ height: METER_STEPS * 2 + 2 }}
      >
        {Array.from({ length: METER_BARS }, (_, i) => (
          <span
            key={i}
            ref={(el) => {
              bars.current[i] = el
            }}
            className="block w-[3px] shrink-0 origin-bottom bg-brand"
            style={{
              height: METER_STEPS * 2,
              transform: `scaleY(${1 / METER_STEPS})`,
            }}
          />
        ))}
      </span>
    </button>
  )
}

/** The player in the navbar, for wherever the card would be over the page
 *  (lib/player-place.ts): the cover, which is the whole button, and the
 *  meter, three rows of the grid tall as the icons beside it are. It's placed
 *  beside them without being one, so the bar is laid out the same with it. */
export function MusicBarControl({ path }: { path: string }) {
  const { state, on, shown, untouched } = useMusicState(path)
  const bars = useRef<Array<HTMLSpanElement | null>>([])
  const line = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const meter = bars.current[0]
    if (!shown || !meter) return
    const levels = new Float32Array(METER_BARS)
    const smoothed = new Float32Array(METER_BARS)
    const drawn = new Uint8Array(METER_BARS)
    return frameLoop(meter, (fresh) => {
      if (line.current)
        line.current.style.transform = `scaleX(${Math.round(music.progress * 200) / 200})`
      music.meter(levels)
      if (fresh) smoothed.set(levels)
      drawBars(bars.current, levels, smoothed, drawn)
    })
  }, [shown])
  if (!shown) return null
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            data-no-stamp
            data-untouched={untouched ? '' : undefined}
            onClick={() => music.toggle()}
            aria-label={on ? t('Turn the sound off') : t('Turn the sound on')}
          />
        }
        className="music-bar group/music absolute top-1/2 right-full h-8 -translate-y-1/2 items-stretch border border-border-subtle bg-bg/85 touch-manipulation transition-[border-color,opacity] duration-150 ease-out before:absolute before:-inset-1.5 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring starting:opacity-0 max-md:mr-2 lg:mr-(--pxc-fit,10px) lg:h-[calc(var(--pxr)*3)] md:max-lg:mr-2.5"
      >
        <span
          className="relative flex aspect-square h-full items-center justify-center bg-cover bg-center text-white"
          style={{ backgroundImage: `url(${TRACK.art})` }}
        >
          <span
            className={cn(
              'absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity duration-150 ease-out',
              on && 'opacity-0 group-hover/music:opacity-100',
            )}
          >
            {on ? (
              <VolumeIcon className="size-4" />
            ) : (
              <VolumeOffIcon className="size-4" />
            )}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="flex items-center gap-[2px] self-center px-1.5"
          style={{ height: METER_STEPS * 2 + 2 }}
        >
          {Array.from({ length: METER_BARS }, (_, i) => (
            <span
              key={i}
              ref={(el) => {
                bars.current[i] = el
              }}
              className="block w-[3px] shrink-0 origin-center bg-brand"
              style={{
                height: METER_STEPS * 2,
                transform: `scaleY(${1 / METER_STEPS})`,
              }}
            />
          ))}
        </span>
        <span
          ref={line}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 origin-left bg-brand"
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

export function MusicControl({ path = '/' }: { path?: string }) {
  const { state, on, shown, untouched } = useMusicState(path)

  // The progress line, the meter and the readout are driven straight from
  // the track each frame, outside React, so the card never re-renders for
  // them. While a hand is on the range, the range leads and the track
  // follows; otherwise the track leads.
  const line = useRef<HTMLSpanElement>(null)
  const range = useRef<HTMLInputElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const bars = useRef<Array<HTMLSpanElement | null>>([])
  const scrubbing = useRef(false)
  /** The time, shown in the readout and said by the range ("1:23 / 4:59", not
   *  "277 of 1000"); written only when it changes. The readout's one text
   *  node is rewritten in place: swapping it for a new one (textContent)
   *  changes the tree, and the page's :has() rules then restyle all of it,
   *  some 20 ms a second on a wide screen. */
  const told = useRef('')
  const tell = (seconds: number) => {
    const now = clock(seconds)
    const total = clock(music.duration)
    if (now + total === told.current) return
    told.current = now + total
    const text = readout.current?.firstChild
    if (text) text.nodeValue = `${now} / ${total}`
    else readout.current?.append(`${now} / ${total}`)
    range.current?.setAttribute('aria-valuetext', `${now} / ${total}`)
  }
  const card = useRef<HTMLDivElement>(null)
  // Kept where it's never over the page (lib/player-place.ts). The server-
  // rendered card is put on the hero's grid before first paint by
  // musicFitScript.
  useLayoutEffect(() => {
    if (!shown) return
    // For the hero, which places it again once its rows are known.
    ;(window as { __fitMusic?: () => void }).__fitMusic = placePlayer
    return watchPlayer()
  }, [shown])
  useLayoutEffect(placePlayer, [state])
  useEffect(() => {
    if (!shown || !card.current) return
    const levels = new Float32Array(METER_BARS)
    const smoothed = new Float32Array(METER_BARS)
    const drawn = new Uint8Array(METER_BARS)
    // Progress in thousandths of the track, the range's own scale: the
    // line is a few hundred pixels long, so a finer step never shows, and
    // it lands on a new one about every third of a second.
    let drawnAt = -1
    return frameLoop(card.current, (fresh) => {
      if (scrubbing.current) drawnAt = -1
      else {
        const at = Math.round(music.progress * 1000)
        if (at !== drawnAt) {
          drawnAt = at
          if (line.current)
            line.current.style.transform = `scaleX(${at / 1000})`
          if (range.current) range.current.value = String(at)
        }
        tell(music.time)
      }
      music.meter(levels)
      if (fresh) smoothed.set(levels)
      drawBars(bars.current, levels, smoothed, drawn)
    })
  }, [shown])

  /** The range rests with the loop while the card is out of sight, but the
   *  keyboard and a screen reader can still be on it: while it has the focus,
   *  this keeps it with the track. */
  const following = useRef(0)
  const follow = () => {
    clearTimeout(following.current)
    const el = range.current
    // Also when it's gone, or moved to the next page without the focus.
    if (!el || el !== document.activeElement) return
    if (!scrubbing.current) {
      el.value = String(Math.round(music.progress * 1000))
      tell(music.time)
    }
    following.current = window.setTimeout(follow, 500)
  }

  /** The range moved, by hand or key: show it at once, and go there. */
  const onScrub = (value: number) => {
    const at = value / 1000
    if (line.current) line.current.style.transform = `scaleX(${at})`
    tell(at * music.duration)
    music.seek(at * music.duration)
  }

  if (!shown) return null
  const title = TRACK.title.replace(/ \(.*\)$/, '')

  return (
    <>
      <div
        ref={card}
        // musicFitScript styles the card and its cover before hydration.
        suppressHydrationWarning
        data-hero-quiet
        data-no-stamp
        // The whole card turns the sound on and off, not only the cover:
        // a click on the title, the name or the meter is the same press.
        // The cover stays the one button (and the one tab stop); the seek
        // range along the foot keeps its own clicks. Since it's a control,
        // its text doesn't select: clicking it on and off quickly would
        // otherwise pick out the words under the pointer.
        onClick={(event) => {
          const target = event.target as HTMLElement
          if (target.closest('button, input')) return
          music.toggle()
        }}
        className="music-card group/card pointer-events-auto h-[46px] cursor-pointer items-stretch select-none border border-border-subtle bg-bg/85 transition-colors duration-150 ease-out supports-backdrop-filter:backdrop-blur-sm hover:border-border-strong"
      >
        <button
          suppressHydrationWarning
          type="button"
          onClick={() => music.toggle()}
          // The label says what a press does, so it isn't also a pressed /
          // not-pressed toggle: both together read "turn the sound off,
          // pressed".
          aria-label={on ? t('Turn the sound off') : t('Turn the sound on')}
          title={on ? t('Sound off') : t('Sound on')}
          className="relative size-11 shrink-0 self-center border-r border-border-subtle bg-cover bg-center text-white touch-manipulation focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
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
        {/* Everything right of the cover: the text, the meter, and the
            progress line with its range along the foot. The line starts at
            the cover's edge rather than under it, so early progress isn't a
            notch on the cover's corner. */}
        <div className="relative flex min-w-0 flex-1 items-stretch">
          {/* One grid cell in from the cover and the right edge (10 px without
            the grid), about what's left above and below the letters, so
            the card is inset the same all round. */}
          <span className="flex min-w-0 flex-col justify-center px-[var(--pxc-fit,0.625rem)] leading-tight whitespace-nowrap">
            <span className="font-sans text-[12px] font-medium text-text sm:text-[13px]">
              {state === 'failed' ? t('The sound could not start') : title}
            </span>
            <span className="relative mt-0.5 font-mono text-[12px] text-text-secondary sm:text-[13px]">
              {/* Until the sound has first been turned on, the line says what
                the card does; after that it's the artist. The hint is
                narrower than the title, so the card's width doesn't move. */}
              <span
                className={
                  'transition-opacity duration-150 ease-out group-has-[input:hover]/card:opacity-0 group-has-[input:focus-visible]/card:opacity-0 group-has-[input:active]/card:opacity-0' +
                  (untouched ? ' text-brand' : '')
                }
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
          <span
            aria-hidden="true"
            className="mr-[var(--pxc-fit,0.625rem)] ml-auto flex w-[18px] shrink-0 items-center gap-[2px] self-center"
            style={{ height: METER_STEPS * 2 + 2 }}
          >
            {Array.from({ length: METER_BARS }, (_, i) => (
              <span
                key={i}
                ref={(el) => {
                  bars.current[i] = el
                }}
                className="block w-[3px] shrink-0 origin-center bg-brand"
                style={{
                  height: METER_STEPS * 2,
                  transform: `scaleY(${1 / METER_STEPS})`,
                }}
              />
            ))}
          </span>
          {/* Progress and seeking, along the foot of the card. The painted line
          is the span; the range on top of it is the control, with a hit
          area a good deal taller than the line it draws and no handle of
          its own: the end of the line is the handle. */}
          {/* Thickens on hover by scaling, not by height: the outer span
            scales up and down, the inner one across with the track. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-px h-[4px] origin-bottom scale-y-50 transition-transform duration-150 ease-out group-hover/card:scale-y-100 group-has-[:focus-visible]/card:scale-y-100 motion-reduce:transition-none"
          >
            <span
              ref={line}
              className="block h-full origin-left bg-brand"
              style={{ transform: 'scaleX(0)' }}
            />
          </span>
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
            onFocus={follow}
            onBlur={() => clearTimeout(following.current)}
            onKeyDown={follow}
            onInput={(event) => onScrub(Number(event.currentTarget.value))}
            className="music-seek absolute inset-x-0 -bottom-[6px] h-[14px] w-full cursor-pointer touch-none appearance-none bg-transparent focus-visible:outline-none"
          />
        </div>
      </div>
      {/* Puts the card on the grid before first paint. */}
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: musicFitScript }}
      />
    </>
  )
}
