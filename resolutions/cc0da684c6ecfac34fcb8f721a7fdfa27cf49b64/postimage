import { useEffect, useRef } from 'react'
import {
  NOT_FOUND_HEIGHT,
  NOT_FOUND_ROWS,
  NOT_FOUND_WIDTH,
} from '@/data/not-found-bitmap'
import { WORDMARK_HEIGHT, WORDMARK_WIDTH } from '@/data/wordmark-bitmap'
import { WORD_MARGIN } from '@/lib/word-margin'
import { bitmapSvg, maskCss, maskElements } from '@/lib/page-masks'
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
/** The square mark's band edges, shared with the favicon (src/lib/favicon.ts). */
export const MARK_STOPS = bandStops(MARK_BANDS)

/** The drawn mark's strokes, in the order they draw. */
const MARK_STROKES = [
  'M640 1160H40V40H1160V1160H720',
  'M600 40V200',
  'M640 200H200V1000H1000V200H880',
  'M600 1160V1040',
  'M40 600H200',
]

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

/**
 * The mark drawn in strokes, in the stock bands, or where a theme gives
 * one (a national theme's flag, as `--t-mark`), in its own blocks: they
 * show through the same strokes, so the mark draws itself the same way.
 */
export function OmarchyMarkDrawn({ className }: { className?: string }) {
  const ref = useMarkRedraw()
  const strokes = MARK_STROKES.map((d) => <path key={d} pathLength={1} d={d} />)
  return (
    <svg
      ref={ref}
      viewBox="0 0 1200 1200"
      fill="none"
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
  /** A CSS mask image to draw the word through instead of the brand SVG. */
  mask?: string
  'data-hero-wordmark'?: boolean
  /** Draw what the flag sets around the word too, outside its box. Not for
   *  the smallest words, where it would be specks. */
  around?: boolean
  /** The word's size in cells, "columns rows", for fitHeroToGrid. */
  'data-hero-cells'?: string
}

/**
 * The pixel wordmark as a mask over currentColor, so the fill can be a theme
 * token. The shape is the layout's --omarchy-wordmark (see page-masks.ts).
 */
export function OmarchyWordmark({
  className,
  label,
  background,
  // The file is the fallback for a page without the layout's copy.
  mask = 'var(--omarchy-wordmark, url(/brand/omarchy-wordmark.svg))',
  around,
  ...rest
}: WordmarkProps) {
  // A flag's emblem (--t-word-emblem) lies over the word's colours, and
  // joins its shape where it crosses a gap between letters, as do the gaps
  // its field fills behind it (--t-word-fill).
  const flag = background === WORDMARK_BANDS
  const emblem = flag ? 'var(--t-word-emblem, none), ' : ''
  const fill = flag ? 'var(--t-word-fill, none), ' : ''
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
        ...(around ? { position: 'relative' } : word),
      }}
      {...rest}
    >
      {/* The mask would cut off what's outside the word's box, so with that
          drawn too, the word is a layer of its own beside it. */}
      {around ? (
        <>
          <div style={{ position: 'absolute', inset: 0, ...word }} />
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
      ) : null}
    </div>
  )
}

/** The 404 page's word, in the page like the wordmark but only on that
 *  page, so it can't blink in after the text either. */
const NOT_FOUND_MASK = [
  {
    name: 'not-found-wordmark',
    svg: bitmapSvg(NOT_FOUND_ROWS, NOT_FOUND_WIDTH),
  },
]
const NOT_FOUND_CSS = maskCss(NOT_FOUND_MASK)
const NOT_FOUND_DEFS = maskElements(NOT_FOUND_MASK)

// The canvas samples each row at its top edge. On the shorter 404 word,
// a band therefore starts on the next whole row.
const rowEdge = (percent: number) =>
  (Math.ceil((percent * NOT_FOUND_HEIGHT) / 100) * 100) / NOT_FOUND_HEIGHT
const NOT_FOUND_BANDS = `var(--t-word, linear-gradient(to bottom, ${BAND_STOPS.map(
  ([color, from, to]) => `${color} ${rowEdge(from)}% ${rowEdge(to)}%`,
).join(', ')}))`

export function NotFoundWordmark({
  className,
  label,
  mask = 'var(--not-found-wordmark)',
  ...rest
}: WordmarkProps) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: NOT_FOUND_CSS }} />
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        style={{ position: 'absolute' }}
        dangerouslySetInnerHTML={{ __html: NOT_FOUND_DEFS }}
      />
      <div
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={className}
        style={{
          aspectRatio: `${NOT_FOUND_WIDTH * 51} / ${NOT_FOUND_HEIGHT * 50}`,
          backgroundColor: 'currentColor',
          backgroundImage: NOT_FOUND_BANDS,
          maskImage: mask,
          maskRepeat: 'no-repeat',
          maskSize: '100% 100%',
          WebkitMaskImage: mask,
          WebkitMaskRepeat: 'no-repeat',
          WebkitMaskSize: '100% 100%',
        }}
        {...rest}
      />
    </>
  )
}
