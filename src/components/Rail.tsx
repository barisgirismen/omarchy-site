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

/**
 * The rail counts from where it starts reading, so everything below works
 * the same in a right-to-left language, where the first slide is on the
 * right and `scrollLeft` runs from 0 down. `way` is which way it reads (1,
 * or -1 from right to left), `scrolled` how far it has scrolled from its
 * start, and `startOf` how far in from there a slide begins.
 */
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

/** One slide as a looping rail draws it: the item, its place among the real
 *  slides (`i`), where gliding to it goes (`at`, below 0 or past the last
 *  for a copy), its place among all the slides drawn (`pos`), and whether
 *  it's a copy. */
export type RailSlide<T> = {
  item: T
  i: number
  at: number
  pos: number
  clone: boolean
}

/**
 * For a looping rail's scroller. Until the rail is in the browser (marked
 * `data-rail-lead`, see `scrollerProps`), its first slide's margin pulls the
 * copies before the real slides back by a round: `--rail-count` slides,
 * each `--rail-card` wide with `--rail-gap` after it. A looping rail sets
 * the last two and sizes its slides and gaps by them.
 */
export const RAIL_LEAD =
  'data-rail-lead:[&>:first-child]:ms-[calc(var(--rail-count)*-1*(var(--rail-card)+var(--rail-gap)))]'

const mod = (n: number, m: number) => ((n % m) + m) % m

/** Runs before paint in the browser, and quietly not at all on the server. */
const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

export function useRail<T extends HTMLElement = HTMLDivElement>({
  count,
  align = 'center',
  loop = false,
}: {
  /** How many slides the rail holds; slides are re-observed when it changes. */
  count: number
  align?: RailAlign
  /**
   * Endless: the last slide waits to the left of the first. The slides are
   * drawn three times over (see `slides`), the real ones in the middle, and
   * whenever the rail comes to rest on a copy it moves, unseen, to the real
   * slide that looks exactly the same.
   */
  loop?: boolean
}) {
  const scroller = useRef<T>(null)
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)
  /** The thumb's other half, at the track's start, while it wraps past the end. */
  const wrap = useRef<HTMLDivElement>(null)
  const looping = loop && count > 1
  // The copies are in the server's page too, so the last slides already
  // wait left of the first when it paints. The server has no scroll
  // position to start on the real first slide with, though, so until the
  // rail is in the browser the first copy's margin pulls the copies before
  // the real slides back by a round (RAIL_LEAD). In the browser, before
  // anything is painted, the margin goes and the rail scrolls by the same.
  const [placed, setPlaced] = useState(false)
  /** Where the real slides start among those drawn. */
  const offset = looping ? count : 0
  const [index, setIndex] = useState(0)
  const touching = useRef(false)
  // Once a looping rail is close, its images all load: a copy, or the real
  // slide it hands over to, must never be the first of its kind on screen
  // and show blank while its image loads.
  const [near, setNear] = useState(false)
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

  /**
   * Rounds each round of a looping rail's slides to whole pixels, with a
   * fraction of a pixel more after its last slide. Slides sized as a share
   * of the column are a fraction of a pixel wide, so a round of them is
   * too, and a rail only scrolls by whole pixels: it started a fraction of
   * a pixel off the real first slide, beside the column a rail that doesn't
   * loop starts on exactly.
   */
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

  /**
   * Lights each slide by how much of it sits inside the content column, as
   * `--rail-lit` from 0 (peeking in from the bleed) to 1 (wholly inside).
   * Written straight onto the slides on every scroll frame, so a swipe
   * hands the light from one card to the next under the finger instead of
   * dimming every card while none of them is wholly in. The column runs
   * from the rail's padding to the same distance short of its far edge.
   */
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

  /**
   * Sizes and places the thumb, and notes whether the rail is at either
   * end. The rail is full-bleed, so its own scrollbar would stretch the
   * whole window; the one drawn in the content column mirrors the rail's
   * proportions instead.
   */
  const syncThumb = useCallback(() => {
    const el = scroller.current
    const bar = thumb.current
    if (!el) return
    if (looping) {
      // The track stands for one round of the real slides, and the thumb
      // for one slide: the one the rail is on, running off the end onto
      // the start on its way from the last slide to the first.
      const round = Math.max(1, setWidth(el))
      const first = el.children[offset] as HTMLElement | undefined
      const home = first ? targetFor(el, first) : 0
      const progress = mod(scrolled(el) - home, round) / round
      // In whole device pixels: a thumb at a fraction of one leaves a
      // hairline where it meets the track's edge. The second half only
      // shows while the thumb runs past the track's end, so a thumb that
      // just reaches the end leaves no sliver of it at the start.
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
        rest.style.visibility = past ? 'visible' : 'hidden'
      }
      setEdges((was) =>
        !was.start && !was.end ? was : { start: false, end: false },
      )
      light(el)
      return
    }
    if (wrap.current) wrap.current.style.opacity = '0'
    if (!bar) return
    const reach = el.scrollWidth - el.clientWidth
    // Measure the cards, not the bleed: the rail's side padding is in both
    // widths, and counting it made the thumb claim far more of the rail was
    // in view than the cards in the column show.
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
    // `light` and `setWidth` read the rail as it is, so aren't listed.
  }, [looping, offset, targetFor])

  /**
   * On a looping rail at rest on a copy, moves to the real slide that looks
   * the same. Both sit the same way in view, so nothing on screen changes.
   * Not while a finger, a drag or a glide still has the rail.
   */
  const settle = useCallback(() => {
    const el = scroller.current
    if (!el || !looping || glide.current) return
    if (drag.current.active || thumbDrag.current.active || touching.current)
      return
    const at = nearestPos()
    if (at >= count && at < count * 2) return
    scrollTo(el, scrolled(el) + (at < count ? 1 : -1) * setWidth(el))
    // Light the real slides now, not on the scroll event: that comes a
    // frame after the move is painted, and for that frame the slides now
    // in view would still be dimmed from when they were out of it.
    syncThumb()
    setIndex(mod(nearestPos() - offset, count))
  }, [looping, nearestPos, count, offset, syncThumb])

  /**
   * Animates the strip to a slide and owns the motion for its whole
   * duration. Scroll-snap is suspended until the last frame: mandatory
   * snap resolves the instant it is re-applied, so restoring it while a
   * scroll is still running makes one gesture land twice, which is what
   * made dragging feel like the rail was throwing itself around.
   */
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

  /** Glides to slide `i`, counted from the real first one. On a looping
   *  rail, -1 is the last slide's copy before the first, and `count` the
   *  first's copy after the last: either way, the rail goes the short way. */
  const glideTo = useCallback(
    (i: number) => glidePos(i + offset),
    [glidePos, offset],
  )

  /** Brings slide `i` (counted as for `glideTo`) into view when it's dimmed,
   *  the short way: centred, or lined up at the start of the column when it
   *  peeks in before it and at its end when it peeks in after it.
   *  A slide already wholly in view stays put. */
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
    const to = d.startIndex + turned
    glidePos(looping ? to : Math.max(0, Math.min(count - 1, to)))
  }

  const onClickCapture = (e: MouseEvent) => {
    // A drag is not a click: swallow it so nothing plays or jumps.
    if (drag.current.moved > DRAG_SLOP) {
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

  useEffect(() => {
    const el = scroller.current
    if (!loop || !el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setNear(true)
        io.disconnect()
      },
      { rootMargin: '800px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [loop])

  // Loaded isn't enough: an image is decoded the first time it's painted,
  // and until then it paints nothing. Decode them all up front.
  useEffect(() => {
    const el = scroller.current
    if (!near || !looping || !el) return
    for (const img of el.querySelectorAll('img')) img.decode().catch(() => {})
  }, [near, looping])

  // In the browser, trade the first copy's margin for a scroll position,
  // before anything is painted: the real first slide stays where the
  // server's page drew it.
  useBrowserLayoutEffect(() => {
    if (looping) setPlaced(true)
    // Only once: the copies stay for as long as the rail does.
  }, [])
  useBrowserLayoutEffect(() => {
    const el = scroller.current
    if (!looping || !placed || !el) return
    evenRounds()
    const slide = el.children[offset] as HTMLElement | undefined
    if (slide) scrollTo(el, targetFor(el, slide))
    setIndex(0)
    syncThumb()
  }, [placed])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    syncThumb()
    // Browsers restore a scroller's position across a reload, so the rail
    // can come back on a different slide than the one this starts on.
    setIndex(nearest())
    const sizes = new ResizeObserver(() => {
      evenRounds()
      syncThumb()
    })
    sizes.observe(el)
    // The thumb tracks the scroll itself, on a native listener: scroll does
    // not bubble, React re-dispatches it from the root, and a rail that a
    // finger throws is exactly where that is least worth relying on. Which
    // slide is current is settled separately, by the observer below.
    el.addEventListener('scroll', syncThumb, { passive: true })

    // A looping rail settles onto its real slides once scrolling stops, by
    // a swipe, a trackpad or the keyboard alike: on `scrollend`, or a pause
    // in the scroll events where there's none, or a finger lifted from a
    // rail that never moved.
    let rest = 0
    const onScroll = () => {
      clearTimeout(rest)
      rest = window.setTimeout(settle, 150)
    }
    const onTouch = (e: TouchEvent) => {
      touching.current = e.type === 'touchstart'
      if (!touching.current) onScroll()
    }
    if (looping) {
      el.addEventListener('scroll', onScroll, { passive: true })
      el.addEventListener('scrollend', settle)
      el.addEventListener('touchstart', onTouch, { passive: true })
      el.addEventListener('touchend', onTouch, { passive: true })
      el.addEventListener('touchcancel', onTouch, { passive: true })
    }

    // Which slide is current is read from how much of it the rail can see,
    // not from the scroll position. A touch swipe hands its scrolling to the
    // browser - momentum, then snap - and the events that come back from
    // that are not something to rebuild a position from; this is told
    // directly, by the same machinery that drives the scrolling. Centred,
    // the current slide is the one most in view; lined up at the start, it
    // is the first one wholly in view.
    const seen = new Map<number, number>()
    const slides = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const at = (entry.target as HTMLElement).dataset.slide
          if (at !== undefined) seen.set(Number(at), entry.intersectionRatio)
        }
        if (glide.current) return
        // A looping rail's copies fill the bleed on both sides, where whole
        // slides are in view too: read it from where it's scrolled instead.
        if (looping) return setIndex(mod(nearestPos() - offset, count))
        let best = 0
        let most = -1
        let firstWhole = Infinity
        seen.forEach((ratio, at) => {
          if (ratio > most) {
            most = ratio
            best = at
          }
          if (ratio >= 0.98 && at < firstWhole) firstWhole = at
        })
        setIndex(align === 'start' && firstWhole < Infinity ? firstWhole : best)
      },
      { root: el, threshold: [0, 0.25, 0.5, 0.75, 0.98, 1] },
    )
    for (const slide of el.children) slides.observe(slide)

    return () => {
      sizes.disconnect()
      slides.disconnect()
      el.removeEventListener('scroll', syncThumb)
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('scrollend', settle)
      el.removeEventListener('touchstart', onTouch)
      el.removeEventListener('touchend', onTouch)
      el.removeEventListener('touchcancel', onTouch)
      clearTimeout(rest)
      stopGlide()
    }
  }, [
    syncThumb,
    settle,
    evenRounds,
    nearest,
    nearestPos,
    align,
    count,
    looping,
    offset,
  ])

  /** The slides to draw: on a looping rail, a copy of them all on either
   *  side of the real ones, the server's page included (see RAIL_LEAD). */
  const slides = <S,>(items: readonly S[]): RailSlide<S>[] => {
    const real = items.map((item, i) => ({
      item,
      i,
      at: i,
      pos: i,
      clone: false,
    }))
    if (!looping) return real
    const n = items.length
    return [
      ...items.map((item, i) => ({
        item,
        i,
        at: i - n,
        pos: i,
        clone: true,
      })),
      ...items.map((item, i) => ({ item, i, at: i, pos: n + i, clone: false })),
      ...items.map((item, i) => ({
        item,
        i,
        at: n + i,
        pos: 2 * n + i,
        clone: true,
      })),
    ]
  }

  return {
    scroller,
    track,
    thumb,
    wrap,
    slides,
    looping,
    /** Whether a looping rail is close enough that its images should all
     *  load now (`loading={rail.near ? 'eager' : 'lazy'}`). */
    near,
    index,
    atStart: edges.start,
    atEnd: edges.end,
    /** Whether the slides have been lit yet. Until they have, a rail that
     *  dims what peeks in from the bleed predicts the first view in CSS;
     *  after, it reads `--rail-lit` on each slide. */
    measured,
    nearest,
    perView,
    glideTo,
    reveal,
    /** Spread onto the scrolling element. */
    scrollerProps: {
      ...(looping && !placed ? { 'data-rail-lead': '' } : {}),
      style: looping ? ({ '--rail-count': count } as CSSProperties) : undefined,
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
  className,
}: {
  rail: Pick<
    ReturnType<typeof useRail>,
    'track' | 'thumb' | 'wrap' | 'looping' | 'thumbProps'
  >
  className?: string
}) {
  const part =
    'h-full cursor-grab bg-brand opacity-0 transition-[background-color,opacity] duration-150 ease-out hover:bg-(--t-field-hover) active:cursor-grabbing active:bg-(--t-field-crest)'
  return (
    <div
      ref={rail.track}
      aria-hidden="true"
      className={cn(
        'relative overflow-hidden',
        className ?? 'mt-5 h-2 bg-border-subtle/50',
      )}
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
