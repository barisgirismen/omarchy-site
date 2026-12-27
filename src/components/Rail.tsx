import { useInView } from 'motion/react'
import { Button } from '@/components/ui/button'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  MouseEvent,
  KeyboardEvent,
} from 'react'
import { cn } from '@/lib/utils'

const GLIDE_MS = 420
const EASE_OUT = (t: number) => 1 - Math.pow(1 - t, 3)
/** How far a flick's speed is projected past where the finger let go. */
const FLICK_MS = 150
/** A gesture turns the page once it has covered this much of a slide. */
const TURN_AT = 0.2
/** A pause before release means the drag was a placement, not a flick. */
const STALE_MS = 90
/** Movement under this is still a click, not a drag. */
const DRAG_SLOP = 6

/** Capture keeps a drag alive past the element's edges. It is a nicety, and
 *  a browser that refuses it must not take the whole gesture down with it. */
const capture = (el: Element, pointerId: number) => {
  try {
    el.setPointerCapture(pointerId)
  } catch {
    /* the drag still tracks through events on the element itself */
  }
}

// Work in reading order. RTL scrollLeft starts at zero and decreases.
const way = (el: HTMLElement) =>
  getComputedStyle(el).direction === 'rtl' ? -1 : 1
const scrolled = (el: HTMLElement) => el.scrollLeft * way(el)
const scrollTo = (el: HTMLElement, to: number) => {
  el.scrollLeft = to * way(el)
}
const startOf = (el: HTMLElement, slide: HTMLElement) =>
  way(el) > 0
    ? slide.offsetLeft
    : el.clientWidth - slide.offsetLeft - slide.offsetWidth

export type RailAlign = 'center' | 'start'

// Before hydration, offset the leading copies by one round. The real first
// card stays on the column when the layout effect replaces this with scrollLeft.
export const RAIL_LEAD =
  'data-rail-lead:[&>:first-child]:ms-[calc(var(--rail-count)*-1*(var(--rail-card)+var(--rail-gap)))]'

const mod = (n: number, m: number) => ((n % m) + m) % m

export function useRail<T extends HTMLElement = HTMLDivElement>({
  count,
  align = 'center',
  loop = false,
}: {
  /** How many slides the rail holds; slides are re-observed when it changes. */
  count: number
  align?: RailAlign
  // On each side of the real slides, render a copy to scroll into.
  loop?: boolean
}) {
  const scroller = useRef<T>(null)
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  /** The thumb's other half, at the track's start, while it wraps past the end. */
  const wrap = useRef<HTMLDivElement>(null)
  const looping = loop && count > 1
  const [placed, setPlaced] = useState(false)
  /** Where the real slides start among those drawn. */
  const offset = looping ? count : 0
  const [index, setIndex] = useState(0)
  const touching = useRef(false)
  const near = useInView(scroller, { once: true, margin: '600px 0px' })
  const [edges, setEdges] = useState({ start: true, end: false })
  // Whether the slides have been lit by measuring the rail yet. Until then
  // each rail predicts its first view in CSS.
  const [measured, setMeasured] = useState(false)
  const glide = useRef(0)
  const drag = useRef({
    active: false,
    id: -1,
    startX: 0,
    startAt: 0,
    moved: 0,
    startIndex: 0,
    lastX: 0,
    lastT: 0,
    speed: 0,
  })
  const thumbDrag = useRef({
    active: false,
    id: -1,
    startX: 0,
    startAt: 0,
    room: 0,
    reach: 0,
  })

  /** The scroll position that shows slide `i` where the rail aligns it. */
  const targetFor = useCallback(
    (el: HTMLElement, slide: HTMLElement) => {
      const first = el.children[0] as HTMLElement | undefined
      const raw =
        align === 'center'
          ? startOf(el, slide) - (el.clientWidth - slide.clientWidth) / 2
          : startOf(el, slide) - (first ? startOf(el, first) : 0)
      return Math.max(0, Math.min(el.scrollWidth - el.clientWidth, raw))
    },
    [align],
  )

  /** The slide nearest where the rail aligns, among all those drawn. */
  const nearestPos = useCallback(() => {
    const el = scroller.current
    if (!el) return 0
    const first = el.children[0] as HTMLElement | undefined
    const from = scrolled(el)
    const at = align === 'center' ? from + el.clientWidth / 2 : from
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement
      const pos =
        align === 'center'
          ? startOf(el, child) + child.clientWidth / 2
          : startOf(el, child) - (first ? startOf(el, first) : 0)
      const dist = Math.abs(pos - at)
      if (dist < bestDist) {
        bestDist = dist
        best = i
      }
    }
    return best
  }, [align])

  /** The slide nearest where the rail aligns, counted from the real first
   *  one: below 0 or past the last on a looping rail's copies. */
  const nearest = useCallback(() => nearestPos() - offset, [nearestPos, offset])

  /** How far apart a slide and its copy sit, on a looping rail. */
  const setWidth = (el: HTMLElement) => {
    const a = el.children[0] as HTMLElement | undefined
    const b = el.children[count] as HTMLElement | undefined
    return a && b ? startOf(el, b) - startOf(el, a) : 0
  }

  // Scrolling rounds to whole pixels. Pad each round to keep the seam on the column.
  const evenRounds = useCallback(() => {
    const el = scroller.current
    if (!el || !looping) return
    const ends = [count - 1, count * 2 - 1, count * 3 - 1].map(
      (i) => el.children[i] as HTMLElement | undefined,
    )
    for (const end of ends) end?.style.removeProperty('margin-inline-end')
    const a = el.children[0]?.getBoundingClientRect().left ?? 0
    const b = el.children[count]?.getBoundingClientRect().left ?? 0
    const round = Math.abs(b - a)
    const extra = Math.ceil(round - 0.01) - round
    if (extra > 0.01)
      for (const end of ends)
        end?.style.setProperty('margin-inline-end', `${extra}px`)
  }, [looping, count])

  /** How many slides fit in view at once, never fewer than one. */
  const perView = useCallback(() => {
    const el = scroller.current
    const first = el?.children[0] as HTMLElement | undefined
    const second = el?.children[1] as HTMLElement | undefined
    if (!el || !first) return 1
    const step = second
      ? startOf(el, second) - startOf(el, first)
      : first.clientWidth
    const gap = Math.max(0, step - first.clientWidth)
    const room = el.clientWidth - startOf(el, first) * 2 + gap
    // A hair of tolerance, so four cards sized to fill the column exactly
    // never round down to three.
    return Math.max(1, Math.floor(room / Math.max(1, step) + 0.05))
  }, [])

  const stopGlide = () => {
    if (glide.current) cancelAnimationFrame(glide.current)
    glide.current = 0
  }

  // Follow the visible fraction while swiping, even when no card is fully in view.
  const light = (el: HTMLElement) => {
    const first = el.children[0] as HTMLElement | undefined
    const pad = first ? startOf(el, first) : 0
    const from = scrolled(el) + pad
    const to = scrolled(el) + el.clientWidth - pad
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement
      const width = Math.max(1, child.offsetWidth)
      const at = startOf(el, child)
      const inside =
        Math.max(0, Math.min(to, at + width) - Math.max(from, at)) / width
      // The sliver a peeking card shows inside the column stays dark, and
      // a card nearly all the way in is already fully lit.
      const lit = Math.min(1, Math.max(0, (inside - 0.15) / 0.7))
      child.style.setProperty('--rail-lit', lit.toFixed(3))
    }
    setMeasured(true)
  }

  const syncThumb = useCallback(() => {
    const el = scroller.current
    const bar = thumb.current
    if (!el) return
    if (looping) {
      // One slide per thumb. Split it across the ends while wrapping.
      const round = Math.max(1, setWidth(el))
      const first = el.children[offset] as HTMLElement | undefined
      const home = first ? targetFor(el, first) : 0
      const progress = mod(scrolled(el) - home, round) / round
      // Fractional device pixels leave a hairline at the edge.
      const across = track.current?.clientWidth ?? 0
      const dpr = window.devicePixelRatio || 1
      const px = (v: number) => `${Math.round(v * dpr) / dpr}px`
      const width = across / count
      const x = progress * across
      if (bar) {
        bar.style.width = px(width)
        bar.style.transform = `translateX(${px(x * way(el))})`
        bar.style.opacity = '1'
      }
      const rest = wrap.current
      if (rest) {
        const past = x + width - across > 0.5
        rest.style.width = px(width)
        rest.style.transform = `translateX(${px((x - across) * way(el))})`
        rest.style.opacity = past ? '1' : '0'
        rest.style.pointerEvents = past ? 'auto' : 'none'
      }
      light(el)
      return
    }
    if (!bar) return
    const reach = el.scrollWidth - el.clientWidth
    // Exclude the bleed from both widths.
    const style = getComputedStyle(el)
    const pad =
      parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) || 0
    const ratio = Math.min(
      1,
      (el.clientWidth - pad) / Math.max(1, el.scrollWidth - pad),
    )
    const progress = reach > 0 ? scrolled(el) / reach : 0
    bar.style.width = `${ratio * 100}%`
    // Percentages here are of the thumb's own width, so the travel is
    // expressed relative to it rather than to the track.
    bar.style.transform = `translateX(${(way(el) * progress * (1 - ratio) * 100) / ratio}%)`
    // Hidden until now: before it is measured the thumb would fill the
    // whole track, then visibly shrink to its real size.
    bar.style.opacity = '1'
    const start = scrolled(el) <= 1
    const end = scrolled(el) >= reach - 1
    setEdges((was) =>
      was.start === start && was.end === end ? was : { start, end },
    )
    light(el)
  }, [looping, offset, targetFor, count])

  // After a swipe or glide onto a copy, switch to the identical real slide.
  const settle = useCallback(() => {
    const el = scroller.current
    if (!el || !looping || glide.current) return
    if (drag.current.active || thumbDrag.current.active || touching.current)
      return
    const at = nearestPos()
    if (at >= count && at < count * 2) return
    scrollTo(el, scrolled(el) + (at < count ? 1 : -1) * setWidth(el))
    // Waiting for the next scroll event would leave the real cards dim for a frame.
    syncThumb()
    setIndex(mod(at - offset, count))
  }, [looping, nearestPos, count, offset, syncThumb])

  // Restoring snap before the last frame makes a single gesture land twice.
  const glidePos = useCallback(
    (pos: number) => {
      const el = scroller.current
      if (!el) return
      const at = Math.max(0, Math.min(el.children.length - 1, pos))
      const slide = el.children[at] as HTMLElement | undefined
      if (!slide) return
      stopGlide()
      setIndex(looping ? mod(at - offset, count) : at)
      const from = scrolled(el)
      const to = targetFor(el, slide)
      const still = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      if (still || Math.abs(to - from) < 1) {
        scrollTo(el, to)
        el.style.scrollSnapType = ''
        settle()
        return
      }
      el.style.scrollSnapType = 'none'
      // Start the clock on the first frame: its timestamp can precede the click handler.
      let start: number | null = null
      const frame = (now: number) => {
        if (start === null) start = now
        const t = Math.min(1, Math.max(0, (now - start) / GLIDE_MS))
        scrollTo(el, from + (to - from) * EASE_OUT(t))
        if (t < 1) {
          glide.current = requestAnimationFrame(frame)
          return
        }
        glide.current = 0
        el.style.scrollSnapType = ''
        settle()
      }
      glide.current = requestAnimationFrame(frame)
    },
    [targetFor, looping, offset, count, settle],
  )

  // Indices outside the real range address the copies on either side.
  const glideTo = useCallback(
    (i: number) => glidePos(i + offset),
    [glidePos, offset],
  )

  // A peeking game moves to the nearest edge of the column.
  const reveal = useCallback(
    (i: number) => {
      const el = scroller.current
      const pos = i + offset
      const slide = el?.children[pos] as HTMLElement | undefined
      if (!el || !slide) return
      const lit = parseFloat(slide.style.getPropertyValue('--rail-lit') || '1')
      if (lit >= 1) return
      if (align === 'center') return glidePos(pos)
      const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0
      const before = startOf(el, slide) < scrolled(el) + pad
      glidePos(before ? pos : pos - perView() + 1)
    },
    [align, glidePos, offset, perView],
  )

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const el = scroller.current
    if (!el) return
    stopGlide()
    drag.current = {
      active: true,
      id: e.pointerId,
      startX: e.clientX,
      startAt: scrolled(el),
      moved: 0,
      startIndex: nearestPos(),
      lastX: e.clientX,
      lastT: performance.now(),
      speed: 0,
    }
    // Snap fights direct scrollLeft writes; suspend it for the drag.
    el.style.scrollSnapType = 'none'
    // Delay pointer capture until dragging so button clicks keep their original target.
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d.active || e.pointerId !== d.id) return
    // Let go outside the rail, before the pointer was captured.
    if (!e.buttons) return endDrag()
    const el = scroller.current
    if (!el) return
    const now = performance.now()
    const elapsed = now - d.lastT
    if (elapsed > 0) {
      const sample = (e.clientX - d.lastX) / elapsed
      d.speed = d.speed * 0.6 + sample * 0.4
    }
    d.lastX = e.clientX
    d.lastT = now
    const dx = e.clientX - d.startX
    const wasClick = d.moved <= DRAG_SLOP
    d.moved = Math.max(d.moved, Math.abs(dx))
    if (wasClick && d.moved > DRAG_SLOP) capture(el, d.id)
    scrollTo(el, d.startAt - dx * way(el))
  }

  const endDrag = () => {
    const d = drag.current
    if (!d.active) return
    d.active = false
    const el = scroller.current
    if (!el) return
    const first = el.children[0] as HTMLElement | undefined
    const second = el.children[1] as HTMLElement | undefined
    const step =
      first && second
        ? startOf(el, second) - startOf(el, first)
        : el.clientWidth || 1
    const coasting = performance.now() - d.lastT < STALE_MS
    const travelled =
      scrolled(el) - d.startAt + (coasting ? -d.speed * way(el) * FLICK_MS : 0)
    const pages = travelled / step
    const turned =
      Math.abs(pages) < TURN_AT
        ? 0
        : Math.sign(pages) * Math.max(1, Math.round(Math.abs(pages)))
    glidePos(d.startIndex + turned)
  }

  const onClickCapture = (e: MouseEvent) => {
    // A drag is not a click: swallow it so nothing plays or jumps.
    if (e.detail && drag.current.moved > DRAG_SLOP) {
      e.preventDefault()
      e.stopPropagation()
      drag.current.moved = 0
    }
  }

  const onThumbDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    const el = scroller.current
    const rail = track.current
    const bar = thumb.current
    if (!el || !rail || !bar) return
    e.preventDefault()
    stopGlide()
    el.style.scrollSnapType = 'none'
    // Looping, the thumb can go round and round: the whole track is one
    // round of the slides.
    const room = looping ? rail.clientWidth : rail.clientWidth - bar.clientWidth
    const reach = looping ? setWidth(el) : el.scrollWidth - el.clientWidth
    thumbDrag.current = {
      active: true,
      id: e.pointerId,
      startX: e.clientX,
      startAt: scrolled(el),
      room,
      reach,
    }
    capture(bar, e.pointerId)
  }

  const onThumbMove = (e: ReactPointerEvent) => {
    const d = thumbDrag.current
    const el = scroller.current
    if (!d.active || e.pointerId !== d.id || !el || d.room <= 0) return
    const to = d.startAt + ((e.clientX - d.startX) * way(el) * d.reach) / d.room
    if (!looping) {
      scrollTo(el, to)
      return
    }
    // Kept within one round of the real slides: past either end, the copies
    // show exactly what the real slides would.
    const first = el.children[offset] as HTMLElement | undefined
    const home = first ? targetFor(el, first) : 0
    scrollTo(el, home + mod(to - home, d.reach))
    syncThumb()
  }

  const onThumbUp = () => {
    if (!thumbDrag.current.active) return
    thumbDrag.current.active = false
    glidePos(nearestPos())
  }

  // Loaded isn't enough: an image is decoded the first time it's painted,
  // and until then it paints nothing. Decode them all up front.
  useEffect(() => {
    const el = scroller.current
    if (!near || !looping || !el) return
    for (const img of el.querySelectorAll('img')) img.decode().catch(() => {})
  }, [near, looping])

  useLayoutEffect(() => {
    if (looping) setPlaced(true)
  }, [looping])
  useLayoutEffect(() => {
    const el = scroller.current
    if (!looping || !placed || !el) return
    evenRounds()
    const slide = el.children[offset] as HTMLElement | undefined
    if (slide) scrollTo(el, targetFor(el, slide))
    setIndex(0)
    syncThumb()
  }, [placed, looping, evenRounds, offset, targetFor, syncThumb])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const sync = () => {
      syncThumb()
      if (looping && !glide.current) setIndex(mod(nearest(), count))
    }
    sync()
    const sizes = new ResizeObserver(() => {
      evenRounds()
      sync()
    })
    sizes.observe(el)
    // A pause covers browsers without scrollend.
    let rest = 0
    const onScroll = () => {
      sync()
      if (!looping) return
      clearTimeout(rest)
      rest = window.setTimeout(settle, 150)
    }
    const onTouch = (e: TouchEvent) => {
      touching.current = e.type === 'touchstart'
      if (!touching.current) onScroll()
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    if (looping) {
      el.addEventListener('scrollend', settle)
      el.addEventListener('touchstart', onTouch, { passive: true })
      el.addEventListener('touchend', onTouch, { passive: true })
      el.addEventListener('touchcancel', onTouch, { passive: true })
    }

    return () => {
      sizes.disconnect()
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('scrollend', settle)
      el.removeEventListener('touchstart', onTouch)
      el.removeEventListener('touchend', onTouch)
      el.removeEventListener('touchcancel', onTouch)
      clearTimeout(rest)
      stopGlide()
    }
  }, [syncThumb, settle, evenRounds, nearest, count, looping])

  const slides = <S,>(items: readonly S[]) =>
    (looping ? [-1, 0, 1] : [0]).flatMap((round) =>
      items.map((item, i) => ({
        item,
        i,
        at: i + round * count,
        clone: round !== 0,
      })),
    )

  const turn = (dir: number) => {
    if (!looping) return glideTo(nearest() + dir * perView())
    // A second press during a wrap continues from the nearest copy.
    const to = index + dir
    const rounds = Math.round((nearest() - to) / count)
    glideTo(to + rounds * count)
  }

  return {
    scroller,
    track,
    thumb,
    wrap,
    slides,
    looping,
    near,
    index,
    atStart: !looping && edges.start,
    atEnd: !looping && edges.end,
    turn,
    // Before the first measurement, dim the cards outside each breakpoint's column.
    lighting: (at: number, phone: number, tablet: number, desktop: number) =>
      measured
        ? 'opacity-[calc(0.4+0.6*var(--rail-lit,1))] brightness-[calc(0.75+0.25*var(--rail-lit,1))]'
        : cn(
            (at < 0 || at >= phone) && 'max-sm:opacity-40 max-sm:brightness-75',
            (at < 0 || at >= tablet) &&
              'sm:max-lg:opacity-40 sm:max-lg:brightness-75',
            (at < 0 || at >= desktop) && 'lg:opacity-40 lg:brightness-75',
          ),
    glideTo,
    reveal,
    /** Spread onto the scrolling element. */
    scrollerProps: {
      ...(looping && !placed ? { 'data-rail-lead': '' } : {}),
      style: looping ? ({ '--rail-count': count } as CSSProperties) : undefined,
      tabIndex: looping ? 0 : undefined,
      onKeyDown: (e: KeyboardEvent) => {
        if (!looping || e.altKey || e.ctrlKey || e.metaKey) return
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        turn(
          (e.key === 'ArrowRight' ? 1 : -1) *
            way(e.currentTarget as HTMLElement),
        )
      },
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onClickCapture,
    },
    /** Spread onto the thumb of the bar. */
    thumbProps: {
      onPointerDown: onThumbDown,
      onPointerMove: onThumbMove,
      onPointerUp: onThumbUp,
      onPointerCancel: onThumbUp,
    },
  }
}

export function RailBar({
  rail,
}: {
  rail: Pick<
    ReturnType<typeof useRail>,
    'track' | 'thumb' | 'wrap' | 'looping' | 'thumbProps'
  >
}) {
  const part =
    'h-full touch-none cursor-grab bg-brand opacity-0 transition-colors duration-150 ease-out motion-reduce:transition-none hover:bg-(--t-field-hover) active:cursor-grabbing active:bg-(--t-field-crest)'
  return (
    <div
      ref={rail.track}
      aria-hidden="true"
      className="relative mt-5 h-2 overflow-hidden bg-border-subtle/50"
    >
      <div ref={rail.thumb} {...rail.thumbProps} className={part} />
      {rail.looping && (
        <div
          ref={rail.wrap}
          {...rail.thumbProps}
          className={cn(part, 'absolute inset-y-0 start-0')}
        />
      )}
    </div>
  )
}

export function RailArrows({
  rail,
  previous,
  next,
  className,
}: {
  rail: Pick<ReturnType<typeof useRail>, 'turn' | 'atStart' | 'atEnd'>
  previous: string
  next: string
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Button
        variant="outline"
        size="icon"
        aria-label={previous}
        disabled={rail.atStart}
        focusableWhenDisabled
        onClick={() => rail.turn(-1)}
      >
        <ChevronLeftIcon className="size-5 rtl:-scale-x-100" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label={next}
        disabled={rail.atEnd}
        focusableWhenDisabled
        onClick={() => rail.turn(1)}
      >
        <ChevronRightIcon className="size-5 rtl:-scale-x-100" />
      </Button>
    </div>
  )
}
