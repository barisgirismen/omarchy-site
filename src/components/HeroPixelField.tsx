import { useEffect, useRef } from 'react'
import { PICKER_STATE_EVENT, THEME_EVENT } from '@/lib/theme'
import {
  GRID_CLEAR_EVENT,
  GRID_EVENT,
  fitCell,
  fitHeroToGrid,
  fitPitch,
  gridRule,
  viewportHeight,
  viewportWidth,
} from '@/lib/pixel-grid'
import {
  WORDMARK_HEIGHT,
  WORDMARK_ROWS,
  WORDMARK_WIDTH,
} from '@/data/wordmark-bitmap'
import {
  ETCH_EVENT,
  effectFromLocation,
  resolveEffect,
  startEtch,
} from '@/lib/etch'
import { BANDS, loadMusic, music } from '@/lib/music'
import { WORD_MARGIN } from '@/lib/word-margin'
import { mixOklab } from '@/lib/oklab'
import type { Etch } from '@/lib/etch'

export type FieldGlyph = {
  rows: readonly string[]
  width: number
  height: number
}

export const WORDMARK_GLYPH: FieldGlyph = {
  rows: WORDMARK_ROWS,
  width: WORDMARK_WIDTH,
  height: WORDMARK_HEIGHT,
}

/** A CSS colour as #rrggbb, as the canvas reads it back: the minifier
 *  writes custom properties as #fff, red or gold, which the field's own
 *  parsing reads only as six hex digits. */
let probe: CanvasRenderingContext2D | null | undefined
function sixDigit(css: string) {
  probe ??= document.createElement('canvas').getContext('2d')
  if (!probe) return css
  probe.fillStyle = '#000000'
  probe.fillStyle = css
  return probe.fillStyle
}

/** The field's colors come from the active theme's --t-field-* tokens. */
function readPalette() {
  const style = getComputedStyle(document.documentElement)
  const token = (name: string, fallback: string) =>
    sixDigit(style.getPropertyValue(name).trim() || fallback)
  return {
    bg: token('--t-field-bg', '#0e0e14'),
    dim: token('--t-field-dim', '#39482e'),
    mid: token('--t-field-mid', '#678549'),
    lit: token('--t-field-lit', '#9ece6a'),
    hover: token('--t-field-hover', '#bbdd97'),
    crest: token('--t-field-crest', '#daecc6'),
    /** A national theme's flag on the word, cell by cell. */
    word: wordGrid(style.getPropertyValue('--t-word-grid').trim()),
    /** The flag's emblem over the word, in pixels finer than its cells. */
    emblem: wordEmblem(style.getPropertyValue('--t-word-emblem').trim()),
    /** The gaps between letters that the flag's field fills behind it. */
    fill: wordFill(style.getPropertyValue('--t-word-fill')),
    /** What the flag sets around the word, outside its box. */
    around: wordAround(style.getPropertyValue('--t-word-around').trim()),
    /** A national theme's flag on the square mark, block by block, as the
     *  navbar's mark and the favicon wear it: a click's stamp wears it too. */
    mark: markBlocks(style.getPropertyValue('--t-mark')),
  }
}

/** Reads `--t-mark` (scripts/lib/national-mark.mjs): an SVG of the mark's
 *  15 by 15 blocks, its rects laid out as a grid of colours. */
function markBlocks(value: string) {
  const svg = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(value.trim())?.[1]
  if (!svg) return null
  const grid: string[][] = Array.from({ length: LOGO_SIZE }, () =>
    Array<string>(LOGO_SIZE).fill(''),
  )
  for (const [, x, y, w, h, fill] of decodeURIComponent(svg).matchAll(
    /<rect x='(\d+)' y='(\d+)' width='(\d+)' height='(\d+)' fill='(#[0-9a-f]+)'/gi,
  ))
    for (let row = +y; row < +y + +h; row++)
      for (let col = +x; col < +x + +w; col++) grid[row][col] = sixDigit(fill)
  return grid
}

/** Reads `--t-word-grid` (scripts/lib/national-palette.mjs): its colours,
 *  a slash, then each row as one letter per cell, the letter a colour's
 *  place in the list. */
function wordGrid(value: string) {
  const [colours, rows] = value.split(' / ').map((part) => part.split(' '))
  if (!rows) return null
  const inks = colours.map(sixDigit)
  const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
  return rows.map((row) => [...row].map((l) => inks[LETTERS.indexOf(l)]))
}

/** Reads `--t-word-emblem` (scripts/lib/national-palette.mjs), written as a
 *  CSS background: the picture, and its box as shares of the word's. */
function wordEmblem(value: string) {
  const [, src, ...shares] =
    /^url\("?(data:image\/png[^")]+)"?\) ([\d.]+)% ([\d.]+)% ?\/ ?([\d.]+)% ([\d.]+)%/.exec(
      value,
    ) ?? []
  if (!src) return null
  // A background's position is a share of the room its size leaves.
  const [left, top, width, height] = shares.map((share) => +share / 100)
  return {
    src,
    x: left * (1 - width),
    y: top * (1 - height),
    width,
    height,
  }
}

/** Reads `--t-word-fill`, an SVG of boxes on the word's cells, 51 by 50 each
 *  and a hair short of their rows: the cells of them that no letter covers,
 *  as [column, row]. */
function wordFill(value: string) {
  const svg = /url\("?([^"]+)"?\)/.exec(value)?.[1] ?? ''
  const boxes = decodeURIComponent(svg).matchAll(/M(\d+) (\d+)h(\d+)v(\d+)/g)
  const cells = new Map<string, [number, number]>()
  for (const box of boxes) {
    const [x, y, w, h] = box
      .slice(1)
      .map((n, i) => Math.round(+n / (i % 2 ? 50 : 51)))
    for (let row = y; row < y + h; row++)
      for (let col = x; col < x + w; col++)
        if (WORDMARK_GLYPH.rows[row][col] !== '1')
          cells.set(`${col} ${row}`, [col, row])
  }
  return [...cells.values()]
}

/** Reads `--t-word-around`: a picture of the word's box and WORD_MARGIN
 *  cells more on every side. */
function wordAround(value: string) {
  const src = /^url\("?(data:image\/svg[^"]+)"?\)$/.exec(value)?.[1]
  if (!src) return null
  const [x, y] = [WORD_MARGIN / WORDMARK_WIDTH, WORD_MARGIN / WORDMARK_HEIGHT]
  return { src, x: -x, y: -y, width: 1 + 2 * x, height: 1 + 2 * y }
}

/** A picture at another size, halved on the way so a large step down keeps
 *  its thin lines. */
function resized(image: HTMLImageElement, width: number, height: number) {
  let from: HTMLImageElement | HTMLCanvasElement = image
  let [w, h] = [image.naturalWidth, image.naturalHeight]
  do {
    w = Math.max(width, Math.ceil(w / 2))
    h = Math.max(height, Math.ceil(h / 2))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return image
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(from, 0, 0, w, h)
    from = canvas
  } while (w > width || h > height)
  return from
}

type Lab = readonly [l: number, a: number, b: number]

/** sRGB bytes to OKLab, so one ink can turn into another without passing
 *  through the muddy middle a straight RGB mix gives two hues. */
function toLab([r, g, b]: readonly [number, number, number]): Lab {
  const linear = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** OKLab back to a CSS colour, clipped into sRGB. */
function fromLab([L, A, B]: Lab) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const byte = (v: number) => {
    const c = Math.min(1, Math.max(0, v))
    return Math.round(
      255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055),
    )
  }
  return `rgb(${byte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)},${byte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)},${byte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)})`
}

/** Classic 8x8 ordered dither matrix, 0..63. */
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36,
  14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23,
  61, 29, 53, 21,
]

const NOISE_SIZE = 128
/** Grid cells per unit of noise: how big the drifting blobs read. */
const CELLS_PER_NOISE = 9
/** Cursor reach, in grid cells. */
const CURSOR_CELLS = 12

/** How much of the field's height the loudest band may climb. */
const SPECTRUM_REACH = 0.92
/** How dense a column gets, and how much of it wears the main ink. */
const SPECTRUM_DENSITY = 0.7
const SPECTRUM_HEAT = 0.5
/** Below this a band is resting and its column shows nothing extra. */
const SPECTRUM_FLOOR = 0.08
/** How bright the sprite's glow is, against the pointer's. */
const SPRITE_STRENGTH = 0.7
/** Seconds the sprite flies before its first stamp, and between stamps. */
const SPRITE_FIRST_STAMP_WAIT = [1, 2] as const
const SPRITE_STAMP_WAIT = [2, 3] as const
const SPRITE_CHARGE_GLOW = 0.4
/** How far the sprite charges a stamp, as a share of a full hold: a
 * quick click's worth, never the bloom a long hold makes. */
const SPRITE_STAMP_CHARGE = [0, 0.2] as const
/** Whether the head script (etchInitScript) still keeps the server's word
 *  out of sight for an effect to make it. */
const wordHeld = () =>
  document.documentElement.classList.contains('etch-pending')

const LASER_BANDS = [
  'crest',
  'crest',
  'crest',
  'crest',
  'hover',
  'hover',
  'hover',
  'lit',
  'lit',
  'lit',
  'lit',
  'mid',
  'mid',
  'mid',
  'dim',
  'dim',
  'dim',
  'dim',
  'dim',
] as const

/** How much of a band's height a beat adds, and how fast that fades. */
const BEAT_REACH = 0.8
const BEAT_DECAY = 0.84

/**
 * The square-spiral logo glyph as a 15x15 bitmap, taken from
 * omarchy-logo.svg, whose every path coordinate is a multiple of 80 in a
 * 1200 viewBox. A click stamps this glyph onto the field grid, growing
 * from under a cell per logo pixel to a few, dissolving through the
 * dither as it fades. Tempo and final size jitter a little per click so
 * no two stamps are quite twins, while every stamp is the same mark.
 */
const LOGO_SIZE = 15
const LOGO_ROWS = [
  '111111111111111',
  '100000010000001',
  '101111110001101',
  '101000000000101',
  '101000000000101',
  '101000000000101',
  '101000000000101',
  '111000000000101',
  '101000000000101',
  '101000000000101',
  '101000000000101',
  '101000000000101',
  '101111111111101',
  '100000010000001',
  '111111110111111',
]

/** The band each logo row wears, 4·2·3·2·4, as the navbar mark's gradient
 *  falls on it. */
const LOGO_ROW_BANDS = [
  'crest',
  'crest',
  'crest',
  'crest',
  'hover',
  'hover',
  'lit',
  'lit',
  'lit',
  'mid',
  'mid',
  'dim',
  'dim',
  'dim',
  'dim',
] as const
/** A stamp wears its bands in full down to this strength, then steps to
 * the field's dim by this one, where the dither has all but taken it. */
const STAMP_FULL = 0.34
const STAMP_GONE = 0.1
const STAMP_FADE_STEPS = 8

const CHARGE_TIME = 1.1
const CHARGE_FROM = 0.45
const CHARGE_GROWTH = 1.6

type Ping = {
  x: number
  y: number
  born: number
  /** Cells per logo pixel at launch and at full bloom. */
  from: number
  to: number
  /** Seconds the stamp takes to bloom out and dissolve. */
  life: number
}

function buildNoise(seed: number) {
  const size = NOISE_SIZE
  let state = seed >>> 0
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }

  let field = new Float32Array(size * size)
  for (let i = 0; i < field.length; i++) field[i] = random()

  // A couple of box passes turn white noise into soft blobs.
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(size * size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const sx = (x + dx + size) % size
            const sy = (y + dy + size) % size
            sum += field[sy * size + sx]
          }
        }
        next[y * size + x] = sum / 9
      }
    }
    field = next
  }

  // Box blurring collapses the range, so stretch it back out.
  let min = Infinity
  let max = -Infinity
  for (const v of field) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const span = max - min || 1
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - min) / span

  return field
}

/** A fixed 64x64 tile of per-cell threshold offsets, tiled over the grid. */
function buildJitter(seed: number) {
  let state = seed >>> 0
  const tile = new Float32Array(64 * 64)
  for (let i = 0; i < tile.length; i++) {
    state = (state * 1664525 + 1013904223) >>> 0
    tile[i] = state / 4294967296
  }
  return tile
}

function sample(field: Float32Array, x: number, y: number) {
  const size = NOISE_SIZE
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = x - xi
  const fy = y - yi
  const x0 = ((xi % size) + size) % size
  const y0 = ((yi % size) + size) % size
  const x1 = (x0 + 1) % size
  const y1 = (y0 + 1) % size
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = field[y0 * size + x0]
  const b = field[y0 * size + x1]
  const c = field[y1 * size + x0]
  const d = field[y1 * size + x1]
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy
}

const FIELD_DENSITY = 0.3

const CLEAR_REACH = 150
const HUSH_REACH = 96
const CLEAR_CURVE = 3
/** The whole cells the hero's resting field keeps clear around its word and copy. */
const HUSH_CELLS = 2
/** How far, in CSS px, the field thins out around the split bar's groups. */
const BAR_HUSH_REACH = 200
/** How much of the field is left right beside them. */
const BAR_HUSH_FLOOR = 0.45
/** The hero's bottom rows that keep their size: the music card's five and
 *  the two below it (fitMusicCard). */
const STEADY_ROWS = 7

type Props = {
  /** Fired once the field has painted, so the SSR wordmark can step aside. */
  onPainted?: () => void
  /**
   * 'hero' draws the wordmark into the field, publishes the lattice for the
   * DOM to snap to, and treats a press on the logo as the theme picker.
   * 'field' is the same drifting texture, the same cursor response and the
   * same click stamps, with none of that: a ground, not a signature.
   */
  variant?: 'hero' | 'field'
  /** The word the field resolves into. Ignored by 'field'. */
  glyph?: FieldGlyph
  /**
   * What a press on the word does. The hero opens the theme picker; the 404
   * goes home. The hover glow and the pointer cursor come with it either way.
   */
  onGlyphPress?: () => void
}

export function HeroPixelField({
  onPainted,
  variant = 'hero',
  glyph = WORDMARK_GLYPH,
  onGlyphPress,
}: Props) {
  // The press handler is read from inside an effect that must outlive every
  // render, so it arrives by ref: putting it in the dependency list would
  // tear down and rebuild the canvas whenever the parent re-rendered.
  const press = useRef(onGlyphPress)
  press.current = onGlyphPress

  const isHero = variant === 'hero'

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const paintedRef = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const finePointer = window.matchMedia(
      '(hover: hover) and (pointer: fine)',
    ).matches
    const noise = buildNoise(0x9ece6a)
    const jitter = buildJitter(0x0a1f14)

    let palette = readPalette()

    /** A CSS colour as [r, g, b], or null if it is not a plain hex/rgb. */
    const parse = (css: string): [number, number, number] | null => {
      const hex = /^#([0-9a-f]{6})$/i.exec(css.trim())
      if (hex) {
        const n = parseInt(hex[1], 16)
        return [n >> 16, (n >> 8) & 255, n & 255]
      }
      const rgb = /^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(css.trim())
      return rgb ? [+rgb[1], +rgb[2], +rgb[3]] : null
    }
    const luma = ([r, g, b]: [number, number, number]) =>
      (r * 299 + g * 587 + b * 114) / 255000
    /** Each ink of the theme in OKLab, filled as the theme's inks are
     *  built, so a blend reads them rather than parsing them every frame. */
    const labs = new Map<string, Lab | null>()
    const labOf = (css: string) => {
      let lab = labs.get(css)
      if (lab === undefined) {
        const rgb = parse(css)
        lab = rgb ? toLab(rgb) : null
        labs.set(css, lab)
      }
      return lab
    }
    // The theme's inks for the word, sorted by brightness, so any colour
    // an effect paints - its own blues, oranges, whites - lands on the
    // nearest ink of the theme instead. Rebuilt when the theme changes.
    let inks: { css: string; rgb: [number, number, number]; l: number }[] = []
    const buildRamp = () => {
      inks = []
      for (const css of [
        palette.dim,
        palette.mid,
        palette.lit,
        palette.hover,
        palette.crest,
      ]) {
        const rgb = parse(css)
        if (rgb) inks.push({ css, rgb, l: luma(rgb) })
        labOf(css)
      }
      labOf(palette.bg)
      inks.sort((a, b) => a.l - b.l)
    }
    buildRamp()
    /** The theme ink nearest in brightness to a packed 0xRRGGBB. */
    const themeInk = (packed: number) => {
      if (inks.length === 0) return palette.lit
      const l = luma([packed >> 16, (packed >> 8) & 255, packed & 255])
      let best = inks[0]
      for (const ink of inks)
        if (Math.abs(ink.l - l) < Math.abs(best.l - l)) best = ink
      return best.css
    }
    /** The resting ink of each cell of the word, in this theme: its bands,
     *  or a national theme's flag. A word of another size (the 404's)
     *  takes them in proportion. */
    let restInks: string[][] = []
    const buildRestInks = () => {
      const word = palette.word
      restInks = []
      for (let row = 0; row < glyph.height; row++) {
        const band = Math.floor((row / glyph.height) * LASER_BANDS.length)
        const line = word?.[Math.floor((row / glyph.height) * word.length)]
        restInks.push(
          Array.from({ length: glyph.width }, (_, col) =>
            line
              ? line[Math.floor((col / glyph.width) * line.length)]
              : palette[LASER_BANDS[band]],
          ),
        )
      }
      for (const line of restInks) for (const ink of line) labOf(ink)
    }
    buildRestInks()
    /** The flag's pictures, its emblem and what it sets around the word:
     *  each once it's in, with the copy last drawn. */
    type FlagPicture = {
      box: NonNullable<typeof palette.emblem>
      image: HTMLImageElement
      ready: boolean
      copy?: { key: string; picture: CanvasImageSource }
    }
    let pictures: FlagPicture[] = []
    const loadPictures = () => {
      pictures = []
      if (!isHero || glyph !== WORDMARK_GLYPH) return
      for (const box of [palette.emblem, palette.around]) {
        if (!box) continue
        const next: FlagPicture = { box, image: new Image(), ready: false }
        pictures.push(next)
        const done = () => {
          next.ready = true
          if (reducedMotion && !disposed) draw(lastDraw)
        }
        next.image.onload = done
        // Without it the word still stands: never hold the hero back for it.
        next.image.onerror = () => {
          pictures = pictures.filter((picture) => picture !== next)
          done()
        }
        next.image.src = box.src
      }
    }
    /** The gaps the flag's field fills and the pictures over the word,
     *  coming in as an effect settles into it. */
    const drawPictures = (alpha: number) => {
      if (alpha <= 0) return
      if (pictures.length > 0) {
        ctx.globalAlpha = alpha
        for (const [col, row] of palette.fill) {
          const x = Math.round(wmX + col * wmCW)
          const y = Math.round(wmY + row * wmCH)
          ctx.fillStyle = restInks[row][col]
          ctx.fillRect(
            x,
            y,
            Math.round(wmX + (col + 1) * wmCW) - x,
            Math.round(wmY + (row + 1) * wmCH) - y,
          )
        }
        ctx.globalAlpha = 1
      }
      for (const picture of pictures) {
        if (!picture.ready) continue
        const { box } = picture
        const x = Math.round(wmX + box.x * glyph.width * wmCW)
        const y = Math.round(wmY + box.y * glyph.height * wmCH)
        const w = Math.round(wmX + (box.x + box.width) * glyph.width * wmCW) - x
        const h =
          Math.round(wmY + (box.y + box.height) * glyph.height * wmCH) - y
        if (w < 1 || h < 1) continue
        const key = `${w} ${h}`
        if (picture.copy?.key !== key)
          picture.copy = { key, picture: resized(picture.image, w, h) }
        ctx.globalAlpha = alpha
        ctx.drawImage(picture.copy.picture, x, y, w, h)
        ctx.globalAlpha = 1
      }
    }
    /** The logo's inks row by row, at each step of its fade: the bands in
     *  full, then mixed toward the field's dim in OKLab, so each step
     *  looks as far from the last. Built per theme, never per cell. */
    let stampInks: string[][] = []
    const buildStampInks = () => {
      const dim = parse(palette.dim)
      stampInks = Array.from({ length: STAMP_FADE_STEPS + 1 }, (_, step) =>
        LOGO_ROW_BANDS.map((band) => {
          const ink = palette[band]
          const rgb = parse(ink)
          if (step === 0 || !rgb || !dim) return ink
          const [r, g, b] = mixOklab(rgb, dim, step / STAMP_FADE_STEPS)
          return `rgb(${r},${g},${b})`
        }),
      )
    }
    buildStampInks()
    /** The ink of a logo row at a stamp's strength. */
    const stampInk = (amp: number, row: number) => {
      const gone = (STAMP_FULL - amp) / (STAMP_FULL - STAMP_GONE)
      const step = Math.round(Math.max(0, Math.min(1, gone)) * STAMP_FADE_STEPS)
      return stampInks[step][row]
    }
    /** The resting ink at a device-px point within the word. */
    const restInkAt = (cx: number, cy: number) => {
      const clamp = (n: number, length: number) =>
        Math.max(0, Math.min(length - 1, n))
      const line = restInks[clamp(Math.floor((cy - wmY) / wmCH), glyph.height)]
      return line[clamp(Math.floor((cx - wmX) / wmCW), glyph.width)]
    }
    /** A colour part way from one ink of the theme to another, in OKLab. */
    const blend = (from: string, to: string, t: number) => {
      if (t <= 0) return from
      if (t >= 1) return to
      const a = labOf(from)
      const b = labOf(to)
      if (!a || !b) return t < 0.5 ? from : to
      return fromLab([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ])
    }
    /** A colour part way from one CSS colour to another. */
    const mix = (from: string, to: string, t: number) => {
      if (t <= 0) return from
      if (t >= 1) return to
      const a = parse(from)
      const b = parse(to)
      if (!a || !b) return t < 0.5 ? from : to
      const c = a.map((v, i) => Math.round(v + (b[i] - v) * t))
      return `rgb(${c[0]},${c[1]},${c[2]})`
    }

    let etch: Etch | null = null
    let etchPending = false
    // The entrance plays only if the word has been kept out of sight since
    // the first paint (see etchInitScript). If the scripts or the engine
    // arrive so late that the word had to be shown already, there is nothing
    // to reveal, and the effects wait for a theme change instead.
    /** Until the first cut has begun, the word's cells stay dark. */
    let awaitingFirstEtch = isHero && !reducedMotion && wordHeld()
    let etchToken = 0
    let disposed = false
    const spectrumOn = isHero && !reducedMotion
    if (spectrumOn) void loadMusic()
    const bandsNow = new Float32Array(BANDS)
    let beatPulse = 0

    let effect = effectFromLocation()
    /** Plays an effect: one asked for, or the entrance, which only plays
     *  while the word is still held back. */
    const beginEtch = (entrance = false) => {
      const token = ++etchToken
      etch?.free()
      etch = null
      const current = () =>
        token === etchToken && !disposed && (!entrance || wordHeld())
      const wanted = async () => {
        // Once shown, the server's word covers the canvas until that has
        // faded in, so an effect waits for it to go.
        while (
          current() &&
          slot &&
          getComputedStyle(slot).visibility !== 'hidden'
        )
          await new Promise(requestAnimationFrame)
        return current()
      }
      void startEtch(
        glyph.rows,
        glyph.width,
        glyph.height,
        [palette.lit, palette.hover, palette.crest],
        resolveEffect(effect),
        wanted,
      )
        .then((next) => {
          if (token !== etchToken || disposed) {
            next?.free()
            return
          }
          etch = next
          if (!entrance) awaitingFirstEtch = false
        })
        .catch((error: unknown) => {
          console.warn('etch: not played', error)
          awaitingFirstEtch = false
        })
    }
    if (awaitingFirstEtch) beginEtch(true)

    const onEtch = (event: Event) => {
      const wanted = (event as CustomEvent<string>).detail
      if (!isHero || reducedMotion || typeof wanted !== 'string') return
      effect = wanted
      etchPending = false
      beginEtch()
    }
    window.addEventListener(ETCH_EVENT, onEtch)

    const onTheme = () => {
      rest = null
      palette = readPalette()
      labs.clear()
      buildRamp()
      buildRestInks()
      loadPictures()
      buildStampInks()
      if (reducedMotion) draw(lastDraw)
      else if (isHero) {
        if (pickerOpen) etchPending = true
        else beginEtch()
      }
    }
    window.addEventListener(THEME_EVENT, onTheme)

    const onPickerState = (event: Event) => {
      pickerOpen = Boolean((event as CustomEvent).detail?.open)
      if (!pickerOpen && etchPending) {
        etchPending = false
        beginEtch()
      }
      if (pickerOpen) {
        targetStrength = 0
        if (sectionEl) sectionEl.style.cursor = ''
      }
    }
    window.addEventListener(PICKER_STATE_EVENT, onPickerState)

    // Device-pixel geometry, recomputed on resize. Everything is drawn on
    // whole device pixels so cell edges stay razor sharp at any DPR.
    let dpr = 1
    let width = 0
    let height = 0
    let cols = 0
    let rows = 0
    // One grid for everything, anchored on the wordmark: the slot rect in
    // device px, divided into whole-pixel cells. Field cells are the same
    // cells as logo pixels, addressed by the same indices, with the
    // wordmark occupying columns 0..80 and rows 0..18; the rest of the
    // field runs into negative and larger indices. Every drawn edge rounds
    // the same grid line, so cells butt pixel-perfectly everywhere.
    let wmX = 0
    let wmY = 0
    let wmCW = 10
    let wmCH = 10
    let cMin = 0
    let rMin = 0
    // The rows between the hero's word and its last STEADY_ROWS share out
    // what's left of the hero's height, as the columns share out its
    // width: rows `stretchFrom` to `stretchTo`, `stretchPitch` px apart
    // from `stretchTop`, each drawn from one whole device px to the next,
    // so the last row ends on the hero's bottom edge. The rows the bar, the
    // word and the music card sit on keep their size. Infinity (no hero):
    // every row is wmCH.
    let stretchFrom = Infinity
    let stretchTo = Infinity
    let stretchTop = 0
    let stretchPitch = 10
    /** Where lattice row `k` starts, in device px down the field. */
    const rowTop = (k: number) => {
      if (k < stretchFrom) return wmY + k * wmCH
      const stretched = Math.min(k, stretchTo) - stretchFrom
      return (
        stretchTop +
        Math.round(stretched * stretchPitch) +
        Math.max(0, k - stretchTo) * wmCH
      )
    }
    /** The lattice row, fractional, at `y` device px down the field. */
    const rowAt = (y: number) => {
      if (y < stretchTop || stretchFrom === Infinity) return (y - wmY) / wmCH
      const end = rowTop(stretchTo)
      return y < end
        ? stretchFrom + (y - stretchTop) / stretchPitch
        : stretchTo + (y - end) / wmCH
    }
    let ramp = new Float32Array(0)
    /** Cells the resting field leaves dark, being near the word or copy. */
    let hushed = new Uint8Array(0)
    /** The bar's two groups, each from its first item to its last and the
     *  bar's height, out to the window's edges and a cell into the middle, in device px down and across the hero with the page at
     *  the top. The bar stays at the top of the window, so the cells it
     *  clears move down the hero as the page scrolls: draw() shifts these by
     *  the scroll each frame. */
    let barBoxes: { l: number; t: number; r: number; b: number }[] = []
    let publishedGrid = ''

    // The quiet block's own box is much taller and wider than the words in
    // it, so the ramp is measured from each line of copy instead. Those
    // boxes hug their text, being centred flex children.
    // Everything the field should stand clear of. On the hero that is the
    // bar's controls and every line the hero itself puts on the page; in the
    // footer it is the blocks marked as readable.
    const quietElements = isHero
      ? [
          ...document.querySelectorAll<HTMLElement>('header a, header button'),
          ...[
            ...document.querySelectorAll<HTMLElement>('[data-hero-quiet]'),
          ].flatMap((el) => [...el.children] as HTMLElement[]),
        ]
      : [...host.parentElement!.querySelectorAll<HTMLElement>('[data-quiet]')]

    const clearReachCss = CLEAR_REACH
    const sectionEl = host.closest<HTMLElement>('section, main')
    // The block a wordless field fills, which it grows to whole rows
    // through --field-grow.
    const ground = isHero ? null : host.parentElement
    const pointer = { x: -1e4, y: -1e4 }
    /** The sprite: where it is and how brightly it glows this frame. */
    const sprite = { x: -1e4, y: -1e4, strength: 0 }
    let visible = true
    let strength = 0
    let targetStrength = 0
    let pings: Ping[] = []
    let holding: { x: number; y: number; start: number } | null = null
    /** A stamp the sprite is charging: where, since when, and how far. */
    let spriteHold: {
      x: number
      y: number
      start: number
      charge: number
    } | null = null
    /** When the sprite next starts charging a stamp. */
    let spriteStampAt = Infinity
    let logoPending = false
    let pickerOpen = false

    /** Test the whole wordmark box to avoid hover flicker between letters. */
    const onLogoAt = (px: number, py: number) =>
      isHero &&
      px >= wmX &&
      py >= wmY &&
      px < wmX + glyph.width * wmCW &&
      py < wmY + glyph.height * wmCH

    /** Exclude interactive controls from field press handling. */
    const onControl = (target: EventTarget | null) =>
      target instanceof Element &&
      target.closest(
        'a, button, input, select, textarea, label, [role="button"], header, [data-no-stamp]',
      ) !== null

    /** 0..1: how far a held press has charged. */
    const chargeOf = (now: number, start: number) =>
      Math.min((now - start) / 1000 / CHARGE_TIME, 1)

    const launch = (x: number, y: number, charge: number, now: number) => {
      const from = CHARGE_FROM + CHARGE_GROWTH * charge
      pings = [
        ...pings.slice(-3),
        {
          x,
          y,
          born: now,
          from,
          to: (from + 1.0 + 3.2 * charge) * (0.92 + Math.random() * 0.16),
          life: (0.65 + 0.55 * charge) * (0.92 + Math.random() * 0.16),
        },
      ]
    }

    const between = ([lo, hi]: readonly [number, number]) =>
      lo + Math.random() * (hi - lo)

    /** How bright a cell of the drifting field is, `t` seconds in. */
    const restingLum = (row: number, col: number, shade: number, t: number) => {
      const u = col / CELLS_PER_NOISE
      const v = row / CELLS_PER_NOISE
      const base =
        0.6 * sample(noise, u + t * 0.14, v - t * 0.055) +
        0.4 * sample(noise, u * 0.55 - t * 0.08, v * 0.55 + t * 0.06)

      const twinkle =
        0.5 +
        0.5 * Math.sin(t * 1.1 + jitter[(row * 37 + col * 11) & 4095] * 6.283)

      return shade * (0.3 + 0.52 * base * base + 0.18 * twinkle) * 0.62
    }

    /** The picture of a field that nothing touches: where the pointer was,
     *  how long it may stand, and for each cell the drift can still light or
     *  darken, whether it's the same `t` seconds in. */
    let rest: {
      x: number
      y: number
      until: number
      same: ((t: number) => boolean)[]
    } | null = null

    const measure = () => {
      // Place the hero's content on the grid first: it can change the
      // hero's height, and it decides where the lattice falls.
      if (isHero && sectionEl)
        fitHeroToGrid(sectionEl, fitCell, fitPitch, gridRule)
      // A field with no word grows its block instead, by under a cell, so
      // its rows end on the bottom edge. Its text rarely makes it a whole
      // number of device px tall, so the growth takes the fraction too and
      // the block is whole rows exactly. Under half a device px past a row
      // counts as that row; the canvas, its bitmap's size, leaves that
      // sliver to the block's clip.
      if (ground) {
        ground.style.setProperty('--field-grow', '0px')
        const base = host.getBoundingClientRect()
        const ratio = window.devicePixelRatio || 1
        const cell = fitCell(viewportWidth(ratio), ratio, viewportHeight(ratio))
        const tall = base.height * ratio
        const grow = Math.ceil((tall - 0.5) / cell) * cell - tall
        if (grow > 0)
          ground.style.setProperty('--field-grow', `${grow / ratio}px`)
      }
      const box = host.getBoundingClientRect()
      if (box.width < 1 || box.height < 1) return false

      // The screen's own ratio, uncapped: a canvas drawn at less than the
      // screen's pixels is stretched to fit, and that blurs or unevens the
      // cell edges.
      dpr = window.devicePixelRatio || 1
      // The canvas is drawn at its bitmap's size, but a box is laid out in
      // 64ths of a CSS px, so at 150% or 300% a bitmap of whole device px
      // often isn't a size a box can be: the box rounds off it, and the
      // bitmap is stretched by the difference. A wordless field's bitmap
      // runs on instead, a few device px past its last row and under the
      // block's clip, to a size that is. The hero is the window's size,
      // which always is. At a zoom like 110% none near it is, and the
      // bitmap stays the box's size.
      const fit = (css: number) => {
        const px = Math.round(css * dpr)
        for (let more = 0; ground && more < 8; more++) {
          const units = ((px + more) * 64) / dpr
          if (Math.abs(units - Math.round(units)) < 0.001) return px + more
        }
        return px
      }
      const nextWidth = fit(box.width)
      const nextHeight = fit(box.height)
      // Assigning canvas.width wipes the buffer, so only do it when the size
      // has actually changed. A drag-resize fires this observer continuously
      // and every needless reset shows up as a flash of empty background.
      if (nextWidth !== width || nextHeight !== height) {
        width = nextWidth
        height = nextHeight
        canvas.width = width
        canvas.height = height
      }
      // Its bitmap's size exactly, so the browser never resamples it to fit
      // a box a fraction of a device px off that.
      canvas.style.width = `${width / dpr}px`
      canvas.style.height = `${height / dpr}px`

      // Scope slot measurements to this hero so the footer cannot use its geometry.
      const slot = isHero
        ? document.querySelector<HTMLElement>('[data-hero-wordmark]')
        : null
      const slotBox = slot?.getBoundingClientRect()
      // Rows are whole device pixels. Columns share the width out from the
      // left edge to the right one (fitPitch), each drawn from one whole
      // device px to the next. The slot is sized in cells already (--pxc,
      // --pxr in styles.css); the word sits on the lattice line nearest it,
      // which fitHeroToGrid put it on to within a px.
      if (slotBox) {
        wmCW = (slotBox.width * dpr) / glyph.width
        wmCH = Math.max(1, Math.round((slotBox.height * dpr) / glyph.height))
        wmX = Math.round(((slotBox.left - box.left) * dpr) / wmCW) * wmCW
        wmY = Math.round((slotBox.top - box.top) * dpr)
      } else {
        // No word to place: the hero's cell size, rows from the top edge (the
        // block was grown to fit them, above), and whole columns from the
        // block's left edge to its right one, so a block between two side
        // columns ends in whole cells at both, not slivers of the window's.
        wmCH = fitCell(viewportWidth(dpr), dpr, viewportHeight(dpr))
        wmCW = fitPitch(Math.round(box.width * dpr), wmCH)
        wmX = 0
        wmY = 0
      }

      // Publish the lattice so DOM controls over the hero (the CTAs, the
      // floating navbar) can snap themselves onto the same grid. Publishing
      // only on change lets the snapper's re-measure requests converge.
      const gridKey = `${wmX},${wmY},${wmCW},${wmCH}`
      if (isHero && gridKey !== publishedGrid) {
        publishedGrid = gridKey
        window.dispatchEvent(
          new CustomEvent(GRID_EVENT, {
            detail: {
              x: box.left + wmX / dpr,
              y: box.top + wmY / dpr,
              cw: wmCW / dpr,
              ch: wmCH / dpr,
            },
          }),
        )
      }

      // Down, whole cells fill the block exactly; across, the columns run
      // edge to edge. Should a column still fall across an edge (the word's
      // own cells set the lattice, and a browser without CSS round() can
      // size those freely), it's drawn cut rather than left out as a strip
      // that doesn't read as part of the field. At a fractional ratio the
      // grown block can come out a device px short of its last row, which
      // keeps the row rather than leaving a strip.
      cMin = Math.floor(-wmX / wmCW + 1e-6)
      rMin = Math.ceil(-wmY / wmCH)
      cols = Math.max(0, Math.ceil((width - wmX) / wmCW - 1e-6) - cMin)
      rows = Math.max(0, Math.floor((height - wmY + 1) / wmCH) - rMin)
      // The hero is the window's height, rarely whole rows of it, so some
      // rows below the word take up the difference (stretchFrom, above) and
      // its bottom row ends on the bottom edge, whole. The bar, the word,
      // the callout, the buttons (fitHeroToGrid) and the music card sit on
      // the rows, so the rows that give are the ones between the buttons
      // and the card, where there are enough of them to share the
      // difference a device px each; otherwise those below the word, the
      // copy's. Too few rows between them and the card, and the card's rows
      // give too.
      stretchFrom = Infinity
      stretchTo = Infinity
      if (isHero) {
        const cta = sectionEl
          ?.querySelector<HTMLElement>('[data-hero-cta]')
          ?.getBoundingClientRect()
        const starts = [glyph.height]
        if (cta && cta.height > 0)
          starts.unshift(
            Math.ceil(((cta.bottom - box.top) * dpr - wmY) / wmCH - 0.001),
          )
        for (const start of starts) {
          const from = Math.max(rMin, start)
          const top = wmY + from * wmCH
          const count = Math.round((height - top) / wmCH)
          if (count < 1) continue
          const steady = count - STEADY_ROWS >= 4 ? STEADY_ROWS : 0
          const shared = count - steady
          const left = Math.abs(height - top - count * wmCH)
          if (start !== glyph.height && (steady === 0 || shared < left))
            continue
          stretchFrom = from
          stretchTo = from + shared
          stretchTop = top
          stretchPitch = (height - steady * wmCH - top) / shared
          rows = from + count - rMin
          break
        }
      }

      const quietBoxes = isHero
        ? []
        : quietElements
            .map((el) => el.getBoundingClientRect())
            .filter((rect) => rect.width >= 1 && rect.height >= 1)
            .map((rect) => ({
              l: (rect.left - box.left) * dpr,
              t: (rect.top - box.top) * dpr,
              r: (rect.right - box.left) * dpr,
              b: (rect.bottom - box.top) * dpr,
            }))
      const clearReach = CLEAR_REACH * dpr
      const clearOf = (x: number, y: number) => {
        if (quietBoxes.length === 0) return 1
        let nearest = Infinity
        for (const q of quietBoxes) {
          const dx = Math.max(q.l - x, 0, x - q.r)
          const dy = Math.max(q.t - y, 0, y - q.b)
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < nearest) nearest = dist
        }
        if (nearest >= clearReach) return 1
        return (nearest / clearReach) ** CLEAR_CURVE
      }

      // On the hero, the resting field stays dark within HUSH_CELLS of the
      // word's box (its counters included), a line of copy or a control in
      // the bar: the ramp only thins it near them, so a cell could still
      // flicker on beside a letter. What a visitor sets off (a click's
      // stamp, the word breaking apart, the cursor's glow) still crosses it.
      // A cell this far off or more stays free, so the clear space is whole
      // cells.
      hushed = new Uint8Array(cols * rows)
      if (isHero) {
        const word = document
          .querySelector<HTMLElement>('[data-hero-wordmark]')
          ?.getBoundingClientRect()
        const zone = HUSH_CELLS * wmCW
        // The hero's own copy and the wordmark, not every quiet element:
        // the music card floating over the corner is one too, and the field
        // runs right up to it.
        const near = [
          ...[
            ...(sectionEl?.querySelectorAll<HTMLElement>('[data-hero-quiet]') ??
              []),
          ].flatMap((el) => [...el.children] as HTMLElement[]),
        ].map((el) => el.getBoundingClientRect())
        if (word) near.push(word)
        // What the flag sets around the word is as near to it as a letter.
        if (word && palette.around) {
          const x = (WORD_MARGIN / WORDMARK_WIDTH) * word.width
          const y = (WORD_MARGIN / WORDMARK_HEIGHT) * word.height
          near.push(
            new DOMRect(
              word.x - x,
              word.y - y,
              word.width + 2 * x,
              word.height + 2 * y,
            ),
          )
        }
        for (const rect of near) {
          if (rect.width < 1 || rect.height < 1) continue
          const l = (rect.left - box.left) * dpr - zone
          const t = (rect.top - box.top) * dpr - zone
          const r = (rect.right - box.left) * dpr + zone
          const b = (rect.bottom - box.top) * dpr + zone
          const c0 = Math.max(0, Math.floor((l - wmX) / wmCW + 0.001) - cMin)
          const c1 = Math.min(cols, Math.ceil((r - wmX) / wmCW - 0.001) - cMin)
          const r0 = Math.max(0, Math.floor(rowAt(t) + 0.001) - rMin)
          const r1 = Math.min(rows, Math.ceil(rowAt(b) - 0.001) - rMin)
          for (let rr = r0; rr < r1; rr++)
            hushed.fill(1, rr * cols + c0, rr * cols + Math.max(c0, c1))
        }
        // The bar's groups, where they sit with the page at the top (taken
        // from wherever the bar has stuck now, less the scroll): the logo
        // and the links from the window's left edge to a cell past Themes,
        // then the icons and Install from a cell before the first icon to
        // the window's right edge. The same boxes as the split bar's
        // panels, and the cells the logo, Themes, the first icon and
        // Install answer in.
        barBoxes = []
        for (const row of document.querySelectorAll<HTMLElement>(
          'header .nav-row',
        )) {
          const bar = row.getBoundingClientRect()
          if (bar.width < 1 || bar.height < 1) continue
          const spans = [Infinity, -Infinity, Infinity, -Infinity]
          for (const el of row.querySelectorAll<HTMLElement>('a, button')) {
            const rect = el.getBoundingClientRect()
            if (rect.width < 1 || rect.height < 1) continue
            const at = el.closest('.nav-icons, [data-nav-install]') ? 2 : 0
            spans[at] = Math.min(spans[at], rect.left)
            spans[at + 1] = Math.max(spans[at + 1], rect.right)
          }
          for (const at of [0, 2]) {
            if (spans[at] > spans[at + 1]) continue
            barBoxes.push({
              l: at ? (spans[at] - box.left) * dpr - wmCW : -box.left * dpr,
              r: at
                ? (window.innerWidth - box.left) * dpr
                : (spans[at + 1] - box.left) * dpr + wmCW,
              t: (bar.top - box.top - window.scrollY) * dpr,
              b: (bar.bottom - box.top - window.scrollY) * dpr,
            })
          }
        }
      }

      ramp = new Float32Array(cols * rows)
      // On the hero the field thins out towards the top, under a bar that
      // spans the window. Split, the bar is only its two groups, which
      // clear their own boxes, so the field runs up to the window's top.
      const split = document
        .querySelector('header.pixel-container')
        ?.hasAttribute('data-nav-split')
      // Split, the bar's two groups are clear boxes in a full field, so the
      // field thins towards them, from BAR_HUSH_FLOOR at their edges to
      // full BAR_HUSH_REACH px out, and the boxes sit in a quieter corner
      // rather than cut out of a busy one.
      const hushReach = BAR_HUSH_REACH * dpr
      const nearBar = (x: number, y: number) => {
        if (!split || !isHero || barBoxes.length === 0) return 1
        let nearest = Infinity
        for (const q of barBoxes) {
          const dx = Math.max(q.l - x, 0, x - q.r)
          const dy = Math.max(q.t - y, 0, y - q.b)
          nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy))
        }
        if (nearest >= hushReach) return 1
        return BAR_HUSH_FLOOR + (1 - BAR_HUSH_FLOOR) * (nearest / hushReach)
      }
      for (let r = 0; r < rows; r++) {
        const y = (rowTop(rMin + r) + rowTop(rMin + r + 1)) / 2
        const ny = (y / height) * 2 - 1
        const clear = isHero
          ? split
            ? 1
            : Math.min(1, Math.max(0.16, (y / dpr - 24) / 130))
          : FIELD_DENSITY
        for (let c = 0; c < cols; c++) {
          const x = wmX + (cMin + c + 0.5) * wmCW
          const nx = (x / width) * 2 - 1
          const rr = Math.sqrt(nx * nx + ny * ny * 0.82)
          const eased = Math.min(1, Math.max(0, (rr - 0.42) / 0.85))
          const shape = isHero ? eased * eased : 1
          ramp[r * cols + c] = shape * clear * clearOf(x, y) * nearBar(x, y)
        }
      }
      rest = null
      return true
    }

    /**
     * How much of the field's ground shows as the hero scrolls away: all of
     * it at the top, 40% halfway, none once only the navbar's height and
     * 2rem of hero are left, so no cells crowd the bar. The word is drawn
     * at full strength over it whatever this is: it's the hero's subject,
     * not its ground.
     */
    const recede = () => {
      if (!isHero) return 1
      const bottom = host.getBoundingClientRect().bottom
      const bar = document.querySelector('header')?.getBoundingClientRect()
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      )
      const end = (bar ? bar.bottom : 0) + 2 * (rem || 16)
      const span = innerHeight - end
      if (span <= 0) return 1
      const e = Math.min(1, Math.max(0, (innerHeight - bottom) / span))
      return e <= 0.5 ? 1 - 1.2 * e : 0.8 * (1 - e)
    }

    const draw = (time: number) => {
      const t = reducedMotion ? 0 : time / 1000

      let spriteGoal = 0
      if (isHero && !reducedMotion) {
        const ts = time / 1000
        const rx = 0.44 * (1 + 0.1 * Math.sin(ts * 0.11))
        const ry = 0.38 * (1 + 0.1 * Math.sin(ts * 0.09 + 2))
        sprite.x = width * (0.5 + rx * Math.sin(ts * 0.65))
        sprite.y = height * (0.48 + ry * Math.sin(ts * 0.39 + 1.1))
        const box = host.getBoundingClientRect()
        spriteGoal =
          strengthAt(box.left + sprite.x / dpr, box.top + sprite.y / dpr) *
          SPRITE_STRENGTH

        // Delay sprite stamps until the wordmark entrance has finished.
        const wordBusy = etch !== null || awaitingFirstEtch
        if (wordBusy) {
          spriteHold = null
          spriteStampAt = Infinity
        } else if (spriteStampAt === Infinity) {
          spriteStampAt = time + between(SPRITE_FIRST_STAMP_WAIT) * 1000
        }
        if (!wordBusy && !spriteHold && time >= spriteStampAt) {
          spriteHold = {
            x: sprite.x,
            y: sprite.y,
            start: time,
            charge: between(SPRITE_STAMP_CHARGE),
          }
        }
        if (spriteHold) {
          spriteHold.x = sprite.x
          spriteHold.y = sprite.y
          spriteGoal *= SPRITE_CHARGE_GLOW
          if (chargeOf(time, spriteHold.start) >= spriteHold.charge) {
            launch(spriteHold.x, spriteHold.y, spriteHold.charge, time)
            spriteHold = null
            spriteStampAt = time + between(SPRITE_STAMP_WAIT) * 1000
          }
        }
      }
      sprite.strength += (spriteGoal - sprite.strength) * 0.08

      // The pointer itself is never smoothed: the cells under the cursor are
      // the cells that light. Only the fade in and out of the field's
      // response is eased.
      strength += (targetStrength - strength) * 0.3

      // A field with no word is still most of the time, but the browser puts
      // the whole canvas on screen anew at every draw. So at rest it's only
      // painted when a cell changes, and every two seconds in case the system
      // has emptied the canvas.
      if (!isHero && !reducedMotion) {
        const { x, y } = pointer
        const still =
          !holding &&
          pings.length === 0 &&
          Math.abs(targetStrength - strength) < 1e-6
        if (
          still &&
          rest?.x === x &&
          rest.y === y &&
          time < rest.until &&
          rest.same.every((same) => same(t))
        )
          return
        rest = still ? { x, y, until: time + 2000, same: [] } : null
      }

      ctx.fillStyle = palette.bg
      ctx.fillRect(0, 0, width, height)

      let beatNow = 0
      let listening = false
      if (spectrumOn) {
        const heard = music.sample(time)
        for (let i = 0; i < BANDS; i++) {
          const rise = heard.bands[i] > bandsNow[i]
          bandsNow[i] += (heard.bands[i] - bandsNow[i]) * (rise ? 0.7 : 0.14)
          if (bandsNow[i] > 0.01) listening = true
        }
        beatNow = heard.beat
        beatPulse = Math.max(beatPulse * BEAT_DECAY, beatNow)
        if (beatPulse < 0.005) beatPulse = 0
      }

      const reachOf = (level: number) =>
        CURSOR_CELLS *
        wmCW *
        (0.45 + 0.55 * level) *
        (1 + BEAT_REACH * beatPulse)
      /** The glows alive this frame: the pointer's and the sprite's. */
      const glows: { x: number; y: number; strength: number; reach: number }[] =
        []
      if (strength > 0.01)
        glows.push({
          x: pointer.x,
          y: pointer.y,
          strength,
          reach: reachOf(strength),
        })
      if (sprite.strength > 0.01)
        glows.push({
          x: sprite.x,
          y: sprite.y,
          strength: sprite.strength,
          reach: reachOf(sprite.strength),
        })

      // Resolve each live click stamp once per frame, not once per cell.
      const stamps: {
        x: number
        y: number
        cellPx: number
        amp: number
      }[] = []
      if (pings.length > 0) {
        pings = pings.filter((ping) => (time - ping.born) / 1000 < ping.life)
        for (const ping of pings) {
          const age = (time - ping.born) / 1000 / ping.life
          const grow = 1 - (1 - age) ** 3
          stamps.push({
            x: ping.x,
            y: ping.y,
            cellPx: wmCW * (ping.from + (ping.to - ping.from) * grow),
            amp: (1 - age) ** 1.7,
          })
        }
      }
      for (const charging of [holding, spriteHold]) {
        if (!charging) continue
        stamps.push({
          x: charging.x,
          y: charging.y,
          cellPx:
            wmCW *
            (CHARGE_FROM + CHARGE_GROWTH * chargeOf(time, charging.start)),
          amp: 0.9,
        })
      }

      // Shown by now, the word isn't taken away again for a late entrance.
      if (awaitingFirstEtch && !wordHeld()) {
        awaitingFirstEtch = false
        etch?.free()
        etch = null
      } else if (etch) awaitingFirstEtch = false
      if (etch && !etch.advance(time)) {
        etch.free()
        etch = null
      }
      const etching = etch !== null || awaitingFirstEtch

      /** The block of the mark the last stampAt found a point in. */
      let stampBlock = { row: 0, col: 0 }
      /** The strongest live stamp covering a device-px point, if any. */
      const stampAt = (cx: number, cy: number) => {
        let amp = 0
        for (const stamp of stamps) {
          const lx = Math.floor((cx - stamp.x) / stamp.cellPx + LOGO_SIZE / 2)
          const ly = Math.floor((cy - stamp.y) / stamp.cellPx + LOGO_SIZE / 2)
          if (lx < 0 || ly < 0 || lx >= LOGO_SIZE || ly >= LOGO_SIZE) continue
          if (LOGO_ROWS[ly][lx] === '1' && stamp.amp > amp) {
            amp = stamp.amp
            stampBlock = { row: ly, col: lx }
          }
        }
        return amp
      }

      // Where the bar's two groups sit with the page at the top, the field
      // stays dark: nothing lights it, the resting cells, the glow, the
      // sprite, the music and a stamp alike, as it stays clear around the
      // headline. Just the groups' boxes, so right past them it lights as
      // anywhere else. They stay put on the hero, so as it scrolls the
      // cells below rise behind the bar and show through its blur.
      const bar = barBoxes

      // The ground's cells fade into the ground colour as the hero leaves;
      // gone, they aren't drawn at all.
      const ground = recede()
      ctx.globalAlpha = ground
      for (let r = 0; ground > 0.005 && r < rows; r++) {
        const row = rMin + r
        const yTop = rowTop(row)
        const yEnd = rowTop(row + 1)
        const y = Math.round(yTop)
        const cellH = Math.round(yEnd) - y
        const cy = (yTop + yEnd) / 2
        // Down, any row the bar covers at all, not just those whose middle
        // it covers: the bar's bottom falls mid-row, and a cell half under
        // a panel shows through its blur.
        const nearBar = bar.filter((group) => yTop < group.b && yEnd > group.t)
        for (let c = 0; c < cols; c++) {
          const col = cMin + c
          if (
            isHero &&
            col >= 0 &&
            col < glyph.width &&
            row >= 0 &&
            row < glyph.height &&
            glyph.rows[row][col] === '1'
          ) {
            continue
          }

          // Across, a group's sides are on grid lines, so a cell is under
          // it by its middle; any wider and the bar looks a cell wider.
          const mid = wmX + (col + 0.5) * wmCW
          const underBar = nearBar.some(
            (group) => mid > group.l && mid < group.r,
          )
          if (underBar) continue
          const shade =
            underBar || hushed[r * cols + c] ? 0 : ramp[r * cols + c]
          let lum = 0

          if (shade > 0.002) {
            lum = restingLum(row, col, shade, t)
          }

          const xLeft = wmX + col * wmCW
          const cx = xLeft + wmCW / 2

          let glowAmount = 0
          for (const glow of underBar ? [] : glows) {
            const dx = cx - glow.x
            const dy = cy - glow.y
            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < glow.reach) {
              const falloff = 1 - dist / glow.reach
              const amount = falloff * falloff * glow.strength
              if (amount > glowAmount) glowAmount = amount
            }
          }
          lum += glowAmount * 0.6

          let waveAmount = 0
          if (stamps.length > 0) {
            waveAmount = stampAt(cx, cy)
            lum += waveAmount * 1.15
          }

          let specAmount = 0
          if (listening && shade > 0.002) {
            const across = (c + 0.5) / cols
            const side = Math.abs(across - 0.5) * 2
            const bandPos = (1 - side) * BANDS - 0.5
            const b0 = Math.max(0, Math.min(BANDS - 1, Math.floor(bandPos)))
            const b1 = Math.min(BANDS - 1, b0 + 1)
            const mixB = Math.max(0, Math.min(1, bandPos - b0))
            const raw = bandsNow[b0] * (1 - mixB) + bandsNow[b1] * mixB
            const level = Math.max(
              0,
              (raw - SPECTRUM_FLOOR) / (1 - SPECTRUM_FLOOR),
            )
            const fromBottom = rows - 1 - r
            const tall = level * rows * SPECTRUM_REACH
            if (level > 0 && fromBottom < tall) {
              specAmount = level * (1 - fromBottom / tall) ** 0.85
              lum += specAmount * SPECTRUM_DENSITY * Math.min(1, shade * 3)
            }
          }

          // Pure Bayer would light the same low-index cells everywhere and
          // read as a regular lattice at this density, so a fixed per-cell
          // offset scatters the resting field while the ordered structure
          // still shows up where the cursor pushes luminance high.
          const threshold =
            0.78 * ((BAYER[(row & 7) * 8 + (col & 7)] + 0.5) / 64) +
            0.22 * jitter[(row & 63) * 64 + (col & 63)]
          const lit = lum > threshold
          if (rest && shade > 0.002) {
            const glow = glowAmount * 0.6
            // The drift adds shade * 0.62 at the most.
            if (glow <= threshold && shade * 0.62 + glow > threshold)
              rest.same.push(
                (at) =>
                  restingLum(row, col, shade, at) + glow > threshold === lit,
              )
          }
          if (!lit) continue

          const heat = Math.max(
            glowAmount,
            waveAmount,
            specAmount * SPECTRUM_HEAT,
          )
          // A click's stamp on a national theme is its flag, each block in
          // its own colour, fading into the field's dim as it dies. On any
          // other theme it wears the logo's band for its row, as the navbar
          // mark does. Anything else takes the field's inks.
          const block =
            palette.mark && waveAmount >= heat
              ? palette.mark[stampBlock.row][stampBlock.col]
              : ''
          ctx.fillStyle = block
            ? heat >= 0.85
              ? block
              : mix(palette.dim, block, heat / 0.85)
            : waveAmount > 0 && waveAmount === heat
              ? stampInk(waveAmount, stampBlock.row)
              : heat > 0.34
                ? palette.lit
                : heat > 0.1
                  ? palette.mid
                  : palette.dim
          const x = Math.round(xLeft)
          ctx.fillRect(x, y, Math.round(xLeft + wmCW) - x, cellH)
        }
      }

      ctx.globalAlpha = 1

      const glowsOnWordmark = isHero
        ? glows.filter(
            (glow) =>
              glow.x > wmX - glow.reach &&
              glow.x < wmX + glyph.width * wmCW + glow.reach &&
              glow.y > wmY - glow.reach &&
              glow.y < wmY + glyph.height * wmCH + glow.reach,
          )
        : []
      const cursorOnWordmark = glowsOnWordmark.length > 0

      /**
       * The ink a wordmark cell takes at a device-px centre: lit at rest,
       * lifted by a stamp washing over it or the cursor passing near it.
       * Shared by the resting word and the
       * metal the laser has cut, so the word answers the pointer while it
       * is still being made.
       */
      const wordmarkInk = (cx: number, cy: number) => {
        let crest = stamps.length > 0 ? stampAt(cx, cy) : 0

        for (const glow of glowsOnWordmark) {
          const dx = cx - glow.x
          const dy = cy - glow.y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < glow.reach) {
            const falloff = 1 - dist / glow.reach
            const hit = falloff * falloff * glow.strength
            if (hit > crest) crest = hit
          }
        }

        return crest > 0.45
          ? palette.crest
          : crest > 0.12
            ? palette.hover
            : restInkAt(cx, cy)
      }

      // Cell edges snap to whole device px with rounding against the shared
      // fractional grid, so adjacent cells always meet exactly: no seams
      // inside letters, and the outer edge lands on the same pixels as the
      // SSR fallback the canvas replaces.
      for (let row = 0; isHero && !etching && row < glyph.height; row++) {
        const bits = glyph.rows[row]
        const yTop = wmY + row * wmCH
        const y = Math.round(yTop)
        const rowHeight = Math.round(yTop + wmCH) - y

        if (stamps.length === 0 && !cursorOnWordmark) {
          // Runs of lit cells in one ink, each drawn as one rect.
          const inks = restInks[row]
          let run = 0
          for (let col = 0; col <= glyph.width; col++) {
            if (
              bits[col] === '1' &&
              (run === 0 || inks[col] === inks[col - 1])
            ) {
              run++
              continue
            }
            if (run > 0) {
              ctx.fillStyle = inks[col - 1]
              const x = Math.round(wmX + (col - run) * wmCW)
              ctx.fillRect(x, y, Math.round(wmX + col * wmCW) - x, rowHeight)
              run = 0
            }
            if (bits[col] === '1') run = 1
          }
          continue
        }

        for (let col = 0; col < glyph.width; col++) {
          if (bits[col] !== '1') continue
          const xLeft = wmX + col * wmCW
          const x = Math.round(xLeft)

          const cx = xLeft + wmCW / 2
          const cy = yTop + wmCH / 2

          ctx.fillStyle = wordmarkInk(cx, cy)
          ctx.fillRect(x, y, Math.round(xLeft + wmCW) - x, rowHeight)
        }
      }

      // The effect's frame on the lattice. A block is a whole cell, answering
      // the pointer like the resting word: a pixel of the word wears the
      // word's own ink for where it stands, the same ink the word rests in,
      // and a block in a colour of the effect's own (a beam's glow, a hot
      // edge, an ember) wears the theme ink nearest it, turning into the
      // word's ink as the effect turns it into the word. A line is drawn
      // thin, corner to corner so rows join. Any other character is a
      // smaller square, sized by the ink the character carries. Colours for
      // everything but blocks are the effect's, built from the theme's inks.
      // Marks land on the field around the word too; those cells are simply
      // painted over.
      if (etch) {
        const stroke = Math.max(1, Math.round(wmCW / 5))
        const settle = etch.settle()
        ctx.lineCap = 'butt'
        for (const cell of etch.cells()) {
          const xLeft = wmX + cell.col * wmCW
          const yTop = wmY + cell.row * wmCH
          const x = Math.round(xLeft)
          const y = Math.round(yTop)
          const cw = Math.round(xLeft + wmCW) - x
          const ch = Math.round(yTop + wmCH) - y
          const ink = themeInk(cell.rgb)
          if (cell.kind === 'block') {
            const rest = restInkAt(xLeft + wmCW / 2, yTop + wmCH / 2)
            const resting = wordmarkInk(xLeft + wmCW / 2, yTop + wmCH / 2)
            ctx.fillStyle =
              resting !== rest
                ? resting
                : mix(
                    blend(palette.bg, blend(ink, rest, cell.word), cell.bright),
                    rest,
                    settle,
                  )
            ctx.fillRect(x, y, cw, ch)
            continue
          }
          if (settle > 0) continue
          if (cell.kind === 'line') {
            ctx.strokeStyle = ink
            ctx.lineWidth = stroke
            ctx.beginPath()
            if (cell.line === 'bar') {
              ctx.moveTo(x + cw / 2, y)
              ctx.lineTo(x + cw / 2, y + ch)
            } else if (cell.line === 'dash') {
              ctx.moveTo(x, y + ch / 2)
              ctx.lineTo(x + cw, y + ch / 2)
            } else if (cell.line === 'down') {
              ctx.moveTo(x, y)
              ctx.lineTo(x + cw, y + ch)
            } else {
              ctx.moveTo(x, y + ch)
              ctx.lineTo(x + cw, y)
            }
            ctx.stroke()
            continue
          }
          ctx.fillStyle = ink
          if (cell.kind === 'part' && cell.parts) {
            for (const [px, py, pw, ph] of cell.parts) {
              const x0 = Math.round(xLeft + px * wmCW)
              const y0 = Math.round(yTop + py * wmCH)
              ctx.fillRect(
                x0,
                y0,
                Math.max(1, Math.round(xLeft + (px + pw) * wmCW) - x0),
                Math.max(1, Math.round(yTop + (py + ph) * wmCH) - y0),
              )
            }
            continue
          }
          const sym = cell.symbol
          const size = Math.max(1, Math.round(cw * Math.sqrt(cell.weight)))
          const low = sym === 0x2c || sym === 0x2e || sym === 0x5f
          const high = sym === 0x27 || sym === 0x60 || sym === 0x22
          const sx = x + Math.round((cw - size) / 2)
          const sy = low
            ? y + ch - size
            : high
              ? y
              : y + Math.round((ch - size) / 2)
          ctx.fillRect(sx, sy, size, size)
        }
      }

      drawPictures(etching ? (etch?.settle() ?? 0) : 1)

      // The server's word stays until this one is as complete.
      if (
        !paintedRef.current &&
        (etching || pictures.every((picture) => picture.ready))
      ) {
        paintedRef.current = true
        onPainted?.()
      }
    }

    let frame = 0
    let lastDraw = 0
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop)
      if (time - lastDraw < 25) return
      lastDraw = time
      draw(time)
    }

    /** Distance to the nearest text or control, used to attenuate the pointer glow. */
    const nearestTo = (
      list: HTMLElement[],
      clientX: number,
      clientY: number,
    ) => {
      let nearest = Infinity
      for (const el of list) {
        const rect = el.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        const dx = Math.max(rect.left - clientX, 0, clientX - rect.right)
        const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom)
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < nearest) nearest = dist
      }
      return nearest
    }

    const reach = isHero ? HUSH_REACH : clearReachCss

    const strengthAt = (clientX: number, clientY: number) => {
      const dist = nearestTo(quietElements, clientX, clientY)
      return dist >= reach ? 1 : (dist / reach) ** CLEAR_CURVE
    }

    const locate = (event: PointerEvent) => {
      const box = host.getBoundingClientRect()
      const inside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom
      return {
        inside,
        strength: strengthAt(event.clientX, event.clientY),
        x: (event.clientX - box.left) * dpr,
        y: (event.clientY - box.top) * dpr,
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!visible) return
      const { inside, strength: level, x, y } = locate(event)
      // While a press is held or the picker is up, the glow stays muted no
      // matter where the cursor wanders; only a move after both are done
      // wakes it back up.
      if (!holding && !pickerOpen) targetStrength = inside ? level : 0
      // Restore logo hover only after the picker closes and the pointer moves.
      const pressable = Boolean(press.current) || (isHero && !reducedMotion)
      const onLogo = pressable && !pickerOpen && inside && onLogoAt(x, y)
      if (sectionEl) sectionEl.style.cursor = onLogo ? 'pointer' : ''
      if (!inside) return
      pointer.x = x
      pointer.y = y
      if (reducedMotion) draw(0)
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!visible) return
      const { inside, x, y } = locate(event)
      if (!inside) return
      pointer.x = x
      pointer.y = y
      if (onLogoAt(x, y)) {
        logoPending = true
        return
      }
      logoPending = false
      if (reducedMotion || onControl(event.target)) return
      targetStrength = 0
      holding = { x, y, start: performance.now() }
    }

    const onPointerUp = (event: PointerEvent) => {
      if (logoPending) {
        logoPending = false
        const { inside, x, y } = locate(event)
        if (inside && onLogoAt(x, y)) {
          if (press.current) press.current()
          else if (isHero && !reducedMotion) beginEtch()
        }
        return
      }
      if (!holding) return
      if (finePointer) {
        const { inside, strength: level } = locate(event)
        targetStrength = inside ? level : 0
      }
      const now = performance.now()
      launch(holding.x, holding.y, chargeOf(now, holding.start), now)
      holding = null
    }

    // Losing the pointer, or the right-click theme picker opening over a
    // held press, cancels the charge rather than firing it.
    const onPointerCancel = () => {
      holding = null
      logoPending = false
    }

    loadPictures()
    // Keep observing zero-size hosts so drawing can start when they become visible.
    let drawing = false
    const startDrawing = () => {
      if (drawing) return
      drawing = true
      if (reducedMotion) draw(0)
      else frame = requestAnimationFrame(loop)
    }
    if (measure()) startDrawing()

    // Pause drawing while the field is outside the viewport.
    const visibility = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (reducedMotion) return
        if (visible && frame === 0) {
          frame = requestAnimationFrame(loop)
        } else if (!visible && frame !== 0) {
          cancelAnimationFrame(frame)
          frame = 0
        }
      },
      { rootMargin: '64px' },
    )
    visibility.observe(host)

    if (finePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
    }
    // The cells the bar clears move with the scroll, so a scroll redraws at
    // once rather than on the loop's next tick, and a still field (reduced
    // motion) is redrawn at all.
    const onScroll = () => {
      if (!visible || !isHero) return
      if (reducedMotion) {
        draw(0)
        return
      }
      lastDraw = performance.now()
      draw(lastDraw)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    // Always attached: the wordmark click must work on touch and under
    // reduced motion too. Stamps gate themselves inside the handlers.
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    window.addEventListener('pointercancel', onPointerCancel, {
      passive: true,
    })
    window.addEventListener('contextmenu', onPointerCancel, {
      passive: true,
    })
    const observer = new ResizeObserver(() => {
      if (!measure()) return
      startDrawing()
      // Repaint in the same tick as the resize. Waiting for the throttled
      // frame would leave a just-cleared buffer on screen mid-drag.
      draw(reducedMotion ? 0 : lastDraw)
    })
    observer.observe(host)
    const slot = isHero ? document.querySelector('[data-hero-wordmark]') : null
    if (slot) observer.observe(slot)

    return () => {
      disposed = true
      etch?.free()
      etch = null
      cancelAnimationFrame(frame)
      observer.disconnect()
      visibility.disconnect()
      window.removeEventListener(THEME_EVENT, onTheme)
      window.removeEventListener(ETCH_EVENT, onEtch)
      window.removeEventListener(PICKER_STATE_EVENT, onPickerState)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      window.removeEventListener('contextmenu', onPointerCancel)
      if (isHero) window.dispatchEvent(new CustomEvent(GRID_CLEAR_EVENT))
    }
    // onPainted stays out, as the press handler does: it's called once.
  }, [isHero])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      // Held by its top left corner: a wordless field's bitmap can run on
      // past the block (measure, above), and held by both sides a canvas in
      // a right-to-left page would run on leftwards instead, its columns
      // off the window's lines.
      className="hero-canvas-in absolute top-0 left-0 h-full w-full select-none"
    />
  )
}
