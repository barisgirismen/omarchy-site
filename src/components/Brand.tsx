import { useEffect, useRef } from 'react'
import { NOT_FOUND_HEIGHT, NOT_FOUND_ROWS } from '@/data/not-found-bitmap'
import { WORDMARK_HEIGHT, WORDMARK_WIDTH } from '@/data/wordmark-bitmap'
import { bitmapMask } from '@/lib/pixel-grid'
import { WORD_MARGIN } from '@/lib/word-margin'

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

type Bands = [color: string, rows: number][]

/** The wordmark's gradient bands, in its 19 pixel rows. */
const BRAND_BANDS: Bands = [
  ['var(--t-field-crest)', 4],
  ['var(--t-field-hover)', 3],
  ['var(--t-field-lit)', 4],
  ['var(--t-field-mid)', 3],
  ['var(--t-field-dim)', 5],
]

/** The square logo's bands, in its 15 cells: the same five shades, split
 *  to its own grid. */
const MARK_BANDS: Bands = [
  ['var(--t-field-crest)', 4],
  ['var(--t-field-hover)', 2],
  ['var(--t-field-lit)', 3],
  ['var(--t-field-mid)', 2],
  ['var(--t-field-dim)', 4],
]

/** Band edges in percent of the height. */
function bandStops(bands: Bands) {
  const total = bands.reduce((sum, [, rows]) => sum + rows, 0)
  const pct = (n: number) => Math.round((n / total) * 100000) / 1000
  let rows = 0
  return bands.map(([color, band]): [string, number, number] => {
    const from = rows
    rows += band
    return [color, pct(from), pct(rows)]
  })
}
const BAND_STOPS = bandStops(BRAND_BANDS)
const MARK_STOPS = bandStops(MARK_BANDS)

/** For each stroke of the mark, when it goes out and comes back (ms), and the
 *  end it's drawn from. Coming back is the logo's own drawing order. */
const STROKES = [
  { out: [110, 500], back: [500, 1020], from: 1 },
  { out: [285, 350], back: [700, 790], from: 1 },
  { out: [0, 280], back: [790, 1165], from: 1 },
  { out: [135, 175], back: [930, 985], from: -1 },
  { out: [100, 140], back: [980, 1035], from: -1 },
]
const ALL_OUT = 500
const REDRAWN = 1165

/** Draws the mark out and back in, in one motion, once a mouse has rested on
 *  its link. Leaving on the way out turns it back from where it is. */
function useRedraw() {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const mark = ref.current!
    const link = mark.closest<HTMLElement>('.mark-draw-trigger')
    if (!link) return
    let timer = 0
    let strokes: Animation[] = []
    const play = () => {
      const easing = 'cubic-bezier(0.45, 0, 0.25, 1)'
      // The mask over a flag's blocks draws the same strokes.
      strokes = Array.from(mark.querySelectorAll('path'), (path, i) => {
        const { out, back, from } = STROKES[i % STROKES.length]
        return path.animate(
          [
            { strokeDashoffset: 0, offset: 0 },
            { strokeDashoffset: 0, offset: out[0] / REDRAWN, easing },
            { strokeDashoffset: from, offset: out[1] / REDRAWN },
            { strokeDashoffset: from, offset: back[0] / REDRAWN, easing },
            { strokeDashoffset: 0, offset: back[1] / REDRAWN },
            { strokeDashoffset: 0, offset: 1 },
          ],
          REDRAWN,
        )
      })
    }
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      if (strokes.some((stroke) => stroke.playState === 'running')) return
      timer = window.setTimeout(play, 300)
    }
    const leave = () => {
      clearTimeout(timer)
      for (const stroke of strokes)
        if (stroke.playbackRate > 0 && Number(stroke.currentTime) < ALL_OUT)
          stroke.reverse()
    }
    link.addEventListener('pointerenter', enter)
    link.addEventListener('pointerleave', leave)
    return () => {
      clearTimeout(timer)
      link.removeEventListener('pointerenter', enter)
      link.removeEventListener('pointerleave', leave)
    }
  }, [])
  return ref
}

/** The drawn mark's strokes, in the order they draw. */
const MARK_STROKES = [
  'M640 1160H40V40H1160V1160H720',
  'M600 40V200',
  'M640 200H200V1000H1000V200H880',
  'M600 1160V1040',
  'M40 600H200',
]

/**
 * The mark drawn in strokes, in the stock bands, or where a theme gives
 * one (a national theme's flag, as `--t-mark`), in its own blocks: they
 * show through the same strokes, so the mark draws itself the same way.
 */
export function OmarchyMarkDrawn({ className }: { className?: string }) {
  const strokes = MARK_STROKES.map((d) => <path key={d} pathLength={1} d={d} />)
  return (
    <svg
      ref={useRedraw()}
      viewBox="0 0 1200 1200"
      fill="none"
      strokeWidth="80"
      aria-hidden="true"
      strokeDasharray="1"
      className={className}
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
          {MARK_STOPS.flatMap(([color, from, to]) => [
            <stop
              key={`${color}-from`}
              offset={`${from}%`}
              stopColor={color}
            />,
            <stop key={`${color}-to`} offset={`${to}%`} stopColor={color} />,
          ])}
        </linearGradient>
        <mask
          id="mark-strokes"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1200"
          height="1200"
        >
          <g stroke="#fff">{strokes}</g>
        </mask>
      </defs>
      <g className="mark-bands">{strokes}</g>
      <foreignObject
        x="0"
        y="0"
        width="1200"
        height="1200"
        mask="url(#mark-strokes)"
        className="mark-blocks"
      >
        <div />
      </foreignObject>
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
  /** A mask other than the brand SVG. */
  mask?: string
  'data-hero-wordmark'?: boolean
  'data-hero-cells'?: number
}

const NOT_FOUND_MASK = bitmapMask(NOT_FOUND_ROWS)

/**
 * The pixel wordmark as a mask over currentColor. Masking the shipped SVG
 * keeps one source of truth for the 211 rects while letting the fill be a
 * theme token.
 */
export function OmarchyWordmark({
  className,
  label,
  background,
  mask = 'url(/brand/omarchy-wordmark.svg)',
  ...rest
}: WordmarkProps) {
  const hero = rest['data-hero-wordmark']
  const emblem = hero ? 'var(--t-word-emblem, none), ' : ''
  const fill = hero ? 'var(--t-word-fill, none), ' : ''
  const shape = `${emblem}${fill}${mask} 0 0 / 100% 100% no-repeat`
  const word = {
    background: `${emblem}${background ?? ''} currentColor`,
    mask: shape,
    WebkitMask: shape,
  }
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{
        aspectRatio: '4131 / 950',
        ...(hero ? { position: 'relative' } : word),
      }}
      {...rest}
    >
      {hero && (
        <>
          <div style={{ position: 'absolute', inset: 0, ...word }} />
          {/* Keep the four trigrams outside the word's mask. */}
          <div
            style={{
              position: 'absolute',
              inset: `${(-100 * WORD_MARGIN) / WORDMARK_HEIGHT}% ${(-100 * WORD_MARGIN) / WORDMARK_WIDTH}%`,
              background:
                'var(--t-word-around, none) 0 0 / 100% 100% no-repeat',
              pointerEvents: 'none',
            }}
          />
        </>
      )}
    </div>
  )
}

// The canvas colours a row by its top edge, so on the shorter 404 word a band
// starts on the next whole row.
const rowEdge = (percent: number) =>
  (Math.ceil((percent * NOT_FOUND_HEIGHT) / 100) * 100) / NOT_FOUND_HEIGHT
const NOT_FOUND_BANDS = `var(--t-word, linear-gradient(to bottom, ${BAND_STOPS.map(
  ([color, from, to]) => `${color} ${rowEdge(from)}% ${rowEdge(to)}%`,
).join(', ')}))`

export function NotFoundWordmark({ className, label, ...rest }: WordmarkProps) {
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{
        backgroundColor: 'currentColor',
        backgroundImage: NOT_FOUND_BANDS,
        maskImage: NOT_FOUND_MASK,
        maskRepeat: 'no-repeat',
        maskSize: '100% 100%',
        WebkitMaskImage: NOT_FOUND_MASK,
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskSize: '100% 100%',
      }}
      {...rest}
    />
  )
}
