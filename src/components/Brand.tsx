import {
  NOT_FOUND_HEIGHT,
  NOT_FOUND_ROWS,
  NOT_FOUND_WIDTH,
} from '@/data/not-found-bitmap'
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

/**
 * The mark drawn in strokes, in the stock bands, or where a theme gives
 * one (a national theme's flag, as `--t-mark`), in its own blocks: they
 * show through the same strokes, so the mark draws itself the same way.
 */
export function OmarchyMarkDrawn({ className }: { className?: string }) {
  const strokes = MARK_STROKES.map((d) => <path key={d} pathLength={1} d={d} />)
  return (
    <svg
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
        maskImage: mask,
        maskRepeat: 'no-repeat',
        maskSize: '100% 100%',
        WebkitMaskImage: mask,
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskSize: '100% 100%',
      }}
      {...rest}
    />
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
