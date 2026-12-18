import { useEffect, useRef } from 'react'
import { NOT_FOUND_HEIGHT, NOT_FOUND_WIDTH } from '@/data/not-found-bitmap'
import { cn } from '@/lib/utils'

/** The square-spiral glyph from public/brand/omarchy-logo.svg, inlined. The
 *  favicon is drawn from this same path, so the two cannot drift apart. */
export const OMARCHY_MARK_PATH =
  'm1200 1200h-480v-80h400v-1040h-479.996v160h-400v720h720v-720h-80v-80h159.996v880h-400v160h-640v-1200h1200zm-1120-80h480v-80h-400l.004-400h-80.004zm0-560h80.004v-400h400v-80h-480.004z'

export function OmarchyMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 1200"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill="currentColor"
        d={OMARCHY_MARK_PATH}
      />
    </svg>
  )
}

/** Brand gradient bands as wordmark pixel rows, shared by wordmark and mark. */
const BRAND_BANDS: [color: string, rows: number][] = [
  ['var(--t-field-crest)', 5],
  ['var(--t-field-hover)', 2],
  ['var(--t-field-lit)', 4],
  ['var(--t-field-mid)', 3],
  ['var(--t-field-dim)', 5],
]
const BAND_ROWS = BRAND_BANDS.reduce((sum, [, rows]) => sum + rows, 0)

/** Band edges in percent of the height. */
const BAND_STOPS = BRAND_BANDS.reduce<{
  stops: [string, number, number][]
  rows: number
}>(
  ({ stops, rows }, [color, band]) => {
    const pct = (n: number) => Math.round((n / BAND_ROWS) * 100000) / 1000
    return {
      stops: [...stops, [color, pct(rows), pct(rows + band)]],
      rows: rows + band,
    }
  },
  { stops: [], rows: 0 },
).stops

/** How long the pointer has to rest on the mark's link before it redraws. */
const MARK_HOVER_INTENT_MS = 300

/**
 * Plays the mark's un-draw and redraw (see .mark-draw in styles.css) once a
 * mouse has rested on the surrounding .mark-draw-trigger link. Leaving while
 * the strokes are still going out plays them back in from where they are;
 * leaving once they are coming back lets them finish. Either way the mark
 * ends whole, and the attribute comes off only then.
 */
function useMarkRedraw() {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const svg = ref.current
    const trigger = svg?.closest<HTMLElement>('.mark-draw-trigger')
    if (!svg || !trigger) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer = 0

    // The attribute comes off once every stroke is whole again. A run cut
    // short is waited out too: the header is carried from page to page,
    // and following the logo home mid-draw moves it, which cancels the
    // strokes and starts them over. Waiting only on the first run, the
    // attribute stayed on for good, and the mark never redrew again.
    const settle = () => {
      Promise.all(
        svg.getAnimations({ subtree: true }).map((a) => a.finished),
      ).then(
        () => svg.removeAttribute('data-drawing'),
        () => {
          if (svg.hasAttribute('data-drawing')) settle()
        },
      )
    }
    const play = () => {
      svg.setAttribute('data-drawing', '')
      settle()
    }
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || still.matches) return
      if (svg.hasAttribute('data-drawing')) {
        // Still drawing: let it finish. Nothing running means the mark is
        // whole and the attribute was left behind; take it off and go on.
        const running = svg
          .getAnimations({ subtree: true })
          .some((a) => a.playState === 'running')
        if (running) return
        svg.removeAttribute('data-drawing')
      }
      timer = window.setTimeout(play, MARK_HOVER_INTENT_MS)
    }
    const leave = () => {
      window.clearTimeout(timer)
      const animations = svg.getAnimations({ subtree: true })
      // The second run on each path is the redraw; until one has begun,
      // the strokes are only going out, so send them straight back (once).
      const returning = animations.some(
        (a) =>
          a.playbackRate < 0 ||
          (a.effect?.getTiming().direction !== 'reverse' &&
            a.effect?.getComputedTiming().progress != null),
      )
      if (!returning) animations.forEach((a) => a.reverse())
    }
    trigger.addEventListener('pointerenter', enter)
    trigger.addEventListener('pointerleave', leave)
    return () => {
      window.clearTimeout(timer)
      trigger.removeEventListener('pointerenter', enter)
      trigger.removeEventListener('pointerleave', leave)
    }
  }, [])
  return ref
}

export function OmarchyMarkDrawn({ className }: { className?: string }) {
  const ref = useMarkRedraw()
  return (
    <svg
      ref={ref}
      viewBox="0 0 1200 1200"
      fill="none"
      stroke="url(#mark-bands)"
      strokeWidth="80"
      aria-hidden="true"
      className={cn('mark-draw', className)}
    >
      <defs>
        <linearGradient
          id="mark-bands"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="0"
          y2="1200"
        >
          {BAND_STOPS.flatMap(([color, from, to]) => [
            <stop
              key={`${color}-from`}
              offset={`${from}%`}
              stopColor={color}
            />,
            <stop key={`${color}-to`} offset={`${to}%`} stopColor={color} />,
          ])}
        </linearGradient>
      </defs>
      <path pathLength={1} d="M640 1160H40V40H1160V1160H720" />
      <path pathLength={1} d="M600 40V200" />
      <path pathLength={1} d="M640 200H200V1000H1000V200H880" />
      <path pathLength={1} d="M600 1160V1040" />
      <path pathLength={1} d="M40 600H200" />
    </svg>
  )
}

/** The brand bands as a background, for any mark. */
export const BRAND_GRADIENT = `linear-gradient(to bottom, ${BAND_STOPS.map(
  ([color, from, to]) => `${color} ${from}% ${to}%`,
).join(', ')})`

/** The word's colours: a theme's own, laid out for the OMARCHY word (a
 *  national theme's flag, as `--t-word`), else the brand bands. */
export const WORDMARK_BANDS = `var(--t-word, ${BRAND_GRADIENT})`

type WordmarkProps = {
  className?: string
  label?: string
  /** A CSS background-image to wear instead of the flat currentColor. */
  background?: string
  'data-hero-wordmark'?: boolean
}

/**
 * The pixel wordmark as a mask over currentColor. Masking the shipped SVG
 * keeps one source of truth for the 211 rects while letting the fill be a
 * theme token.
 */
export function OmarchyWordmark({
  className,
  label,
  background,
  ...rest
}: WordmarkProps) {
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{
        aspectRatio: '4131 / 950',
        backgroundColor: 'currentColor',
        backgroundImage: background,
        maskImage: 'url(/brand/omarchy-wordmark.svg)',
        maskRepeat: 'no-repeat',
        maskSize: '100% 100%',
        WebkitMaskImage: 'url(/brand/omarchy-wordmark.svg)',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskSize: '100% 100%',
      }}
      {...rest}
    />
  )
}

export function NotFoundWordmark({ className, label, ...rest }: WordmarkProps) {
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{
        aspectRatio: `${NOT_FOUND_WIDTH * 51} / ${NOT_FOUND_HEIGHT * 50}`,
        backgroundColor: 'currentColor',
        maskImage: 'url(/brand/not-found-wordmark.svg)',
        maskRepeat: 'no-repeat',
        maskSize: '100% 100%',
        WebkitMaskImage: 'url(/brand/not-found-wordmark.svg)',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskSize: '100% 100%',
      }}
      {...rest}
    />
  )
}
