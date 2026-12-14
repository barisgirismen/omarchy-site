/**
 * The hero field's lattice, published by the canvas so DOM controls sitting
 * over it can align themselves to the same grid. GRID_EVENT fires with
 * { x, y, cw, ch } in CSS px (client coords at measure time) whenever the
 * field's geometry changes; GRID_CLEAR_EVENT fires when the hero unmounts.
 */
export const GRID_EVENT = 'omarchy-pixel-grid'
export const GRID_CLEAR_EVENT = 'omarchy-pixel-grid-clear'

export type PixelGrid = { x: number; y: number; cw: number; ch: number }

/**
 * Translates every [data-px-snap] element onto the nearest cell line.
 * Position only, applied before the frame paints: nothing here resizes or
 * reflows anything, so a snap can never cascade into further layout
 * movement, and a page that never snaps is simply the natural layout.
 * Earlier versions also rounded box sizes to whole cells; the reflow that
 * caused fed back into the grid itself and showed up as the navbar
 * settling through several visibly different states on load.
 */
export function snapToGrid(grid: PixelGrid) {
  const els = [...document.querySelectorAll<HTMLElement>('[data-px-snap]')]
  if (els.length === 0) return

  // Buttons carry transition-all, which would animate the translate and
  // turn measurement into a moving target; freeze, snap, restore.
  for (const el of els) {
    el.style.transition = 'none'
    el.style.transform = ''
  }
  for (const el of els) {
    const r = el.getBoundingClientRect()
    const dx =
      Math.round((r.left - grid.x) / grid.cw) * grid.cw + grid.x - r.left
    const dy =
      el.dataset.pxSnap === 'x'
        ? 0
        : Math.round((r.top - grid.y) / grid.ch) * grid.ch + grid.y - r.top
    el.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`
  }
  requestAnimationFrame(() => {
    for (const el of els) el.style.transition = ''
  })
}

/** Removes everything snapToGrid applied. */
export function clearGridSnap() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-px-snap]')) {
    el.style.transform = ''
    el.style.transition = ''
  }
}

/** The head <style> pixelDprScript writes --dpr and --pxc-fit into.
 *  Server-rendered and persisted across client navigation, which replaces
 *  the root element's attributes and every head element the next page
 *  doesn't also carry. fitHeroToGrid writes it too, by this name. */
export const PIXEL_DPR_STYLE = 'pixel-dpr'

/**
 * The field's cell size, in device px, for a field `width` device px wide:
 * the wordmark slot (88% of the padded width, capped at 896 CSS px) over
 * its 81 columns, rounded to a whole device px. It only grows as the
 * window widens, and holds steady once the slot is capped, so the word
 * never jumps between sizes while a window is resized. Whole, square cells
 * rarely divide the window evenly; what's left over becomes an even margin
 * either side (see fitHeroToGrid), under half a cell each. Self-contained,
 * since the inline scripts carry its source.
 */
export function fitCell(width: number, dpr: number) {
  return Math.max(
    1,
    Math.round((Math.min((width / dpr - 48) * 0.88, 896) * dpr) / 81),
  )
}

/**
 * Publishes devicePixelRatio as --dpr, and the field's cell size as
 * --pxc-fit (see fitCell), before first paint, for the CSS that sizes the
 * hero's cells (--pxc in styles.css). Keeps both current through window
 * resizes, browser zoom and moves between screens.
 */
export const pixelDprScript = `(function(){var s=document.querySelector('style[data-astro-transition-persist="${PIXEL_DPR_STYLE}"]');if(!s)return;var f=${fitCell},d,w,q;function u(){var n=window.devicePixelRatio||1,x=Math.round(document.documentElement.clientWidth*n);if(n!==d){if(q)q.removeEventListener('change',u);q=matchMedia('(resolution: '+n+'dppx)');q.addEventListener('change',u)}if(n===d&&x===w)return;d=n;w=x;s.textContent=':root{--dpr:'+n+';--pxc-fit:'+f(x,n)/n+'px}'}u();addEventListener('resize',u)})()`

/**
 * A bitmap's lit cells as a CSS mask image, one SVG unit per cell, that
 * stretches to fill whatever box it masks. The hero words are drawn
 * through it before the canvas takes over: their cells are square whole
 * pixels, so the brand SVGs, drawn in 51x50 units, would shrink to keep
 * their own proportions inside the box and miss the canvas's pixels.
 */
export function bitmapMask(rows: readonly string[]) {
  let path = ''
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/1+/g)) {
      const w = run[0].length
      path += `M${run.index} ${y}h${w}v1h-${w}z`
    }
  })
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${rows[0].length} ${rows.length}' preserveAspectRatio='none' shape-rendering='crispEdges'><path d='${path}'/></svg>`
  return `url("data:image/svg+xml,${svg.replace(/[<>#%"]/g, encodeURIComponent)}")`
}

/**
 * Lays a hero out on its pixel grid, so every cell of the field is a whole,
 * square cell:
 *
 * - The cell size comes from fitCell, for the hero's own width, and is
 *   written to the head style, so the header's cells agree. Whatever the
 *   cells don't fill across becomes an even margin either side.
 * - Across, the content column moves onto the lattice that margin
 *   starts: at most half a cell at 1x and 2x, a little more where a CSS px
 *   is several device px (see snap).
 * - Down, it moves the same way so the top row is whole, and the hero
 *   grows below the fold, by under a cell, until its bottom row is whole
 *   too.
 *
 * Works in device px, rounding the moves to whole CSS px, where engines
 * paint the server-drawn word, so it lands on the canvas's pixels. The
 * growth is padding plus a matching min-height, so the flex spacers don't
 * give it back by moving the content.
 *
 * Runs before first paint from pixelFitScript, and again whenever the
 * field measures. Self-contained, since pixelFitScript inlines its source;
 * the cell picker comes in as `fit` for the same reason.
 */
export function fitHeroToGrid(section: HTMLElement, fit: typeof fitCell) {
  const column = section.querySelector<HTMLElement>('[data-pixel-column]')
  const slot = section.querySelector<HTMLElement>('[data-hero-cells]')
  if (!column || !slot) return
  column.style.left = ''
  column.style.top = ''
  section.style.paddingBottom = ''
  section.style.minHeight = ''
  const cells = (slot.getAttribute('data-hero-cells') || '').split(' ')
  const cols = Number(cells[0])
  const rows = Number(cells[1])
  const dpr = window.devicePixelRatio || 1
  const style = document.querySelector(
    'style[data-astro-transition-persist="pixel-dpr"]',
  )
  if (style) {
    const across = Math.round(section.getBoundingClientRect().width * dpr)
    const rule = `:root{--dpr:${dpr};--pxc-fit:${fit(across, dpr) / dpr}px}`
    if (style.textContent !== rule) style.textContent = rule
  }
  const box = section.getBoundingClientRect()
  const word = slot.getBoundingClientRect()
  if (!cols || !rows || word.width < 1) return
  const cw = Math.round((word.width * dpr) / cols)
  const ch = Math.round((word.height * dpr) / rows)
  // The lattice line nearest `at`, counting whole cells from `start`, that
  // is also a whole CSS px, since that's where the word can be painted. At
  // 3x a CSS px is 3 device px, so only every third line qualifies; the
  // nearest of those is at most a few cells away. A zoom where none is
  // exact gets the closest.
  const snap = (at: number, start: number, cell: number) => {
    const near = Math.round((at - start) / cell)
    let best = start + near * cell
    let score = Infinity
    for (let k = near - 3; k <= near + 3; k++) {
      const line = start + k * cell
      const miss = Math.abs(line / dpr - Math.round(line / dpr))
      const next = (miss < 0.001 ? 0 : 10 + miss) + Math.abs(k - near)
      if (next < score) {
        score = next
        best = line
      }
    }
    return best
  }
  const margin = Math.floor((Math.round(box.width * dpr) % cw) / 2)
  const left = snap((word.left - box.left) * dpr, margin, cw)
  const dx = Math.round(left / dpr) - (word.left - box.left)
  const top = snap((word.top - box.top) * dpr, 0, ch)
  const dy = Math.round(top / dpr) - (word.top - box.top)
  const border = parseFloat(getComputedStyle(section).borderBottomWidth) || 0
  const below = Math.round((box.bottom - border - word.top - dy) * dpr)
  const grow = (ch - (below % ch)) % ch
  column.style.left = `${dx}px`
  column.style.top = `${dy}px`
  if (grow) {
    section.style.paddingBottom = `${grow / dpr}px`
    section.style.minHeight = `calc(100svh + ${grow / dpr}px)`
  }
}

/** fitHeroToGrid, inline as the hero section's last child, so the server-
 *  drawn word is placed before the browser first paints it. */
export const pixelFitScript = `try{(${fitHeroToGrid})(document.currentScript.parentElement,${fitCell})}catch(e){}`

/** The head <style> fitNavToGrid writes the navbar's grid rules into,
 *  persisted across client navigation like PIXEL_DPR_STYLE. */
export const NAV_GRID_STYLE = 'nav-grid'

/**
 * Lays the desktop navbar on the hero's pixel grid, so every item's edges
 * fall on cell lines. styles.css sizes the items in cells (icons 3x3, rows
 * 3 tall, gaps whole cells, the row one cell down from the top); what CSS
 * can't do is written here, into the persisted <style>:
 *
 * - The row starts and ends on grid lines: the lattice the hero's cells
 *   are drawn on starts at the even margin fitHeroToGrid leaves, and runs
 *   whole cells from there. The ends are the nearest lines to where the
 *   centred, 1152 px container would put them.
 * - Each text link is its label plus at least half a cell either side,
 *   rounded up to whole cells; Install is its label plus its 12 px padding
 *   and border, rounded up the same way. A longer translation still fits.
 * - Each label is centred on its letters, not its text box: a font leaves
 *   a little more blank space before some letters than after others, so
 *   the space from the box's edge to the first letter matches the space
 *   from the last letter to the other edge.
 * - The page's content column follows the bar, so the page lines up with
 *   what you see in it: its left edge is the logo's left edge and its
 *   right edge is Install's.
 *
 * Works from the header's own width, so it holds on every page, with or
 * without a hero behind it. Runs before first paint from navFitScript and
 * again on resize and font loads. Self-contained, since navFitScript
 * inlines its source.
 */
export function fitNavToGrid() {
  const style = document.querySelector(
    'style[data-astro-transition-persist="nav-grid"]',
  )
  const header = document.querySelector<HTMLElement>('header.pixel-container')
  const row = header?.querySelector<HTMLElement>('.nav-row')
  if (!style || !header || !row) return
  const dpr = window.devicePixelRatio || 1
  const cell = Math.round(
    parseFloat(getComputedStyle(row).getPropertyValue('--pxc')) * dpr,
  )
  if (!(cell > 0)) return
  const across = Math.round(header.getBoundingClientRect().width * dpr)
  const margin = Math.floor((across % cell) / 2)
  const line = (at: number) => margin + Math.round((at - margin) / cell) * cell
  const inset = Math.max(24, (across / dpr - 1104) / 2) * dpr
  const left = line(inset)
  const right = across - line(across - inset)
  const range = document.createRange()
  // Width in CSS px: the label plus `sides` device px, up to whole cells.
  // Without `sides`, the element's own padding and borders.
  const fit = (el: Element | null, sides?: number) => {
    if (!el) return 0
    range.selectNodeContents(el)
    const text = range.getBoundingClientRect().width * dpr
    const box = getComputedStyle(el)
    const own =
      (parseFloat(box.paddingLeft) +
        parseFloat(box.paddingRight) +
        parseFloat(box.borderLeftWidth) +
        parseFloat(box.borderRightWidth)) *
      dpr
    return (Math.ceil((text + (sides ?? own) - 0.01) / cell) * cell) / dpr
  }
  // Where a label's first and last letter start and end, from its text
  // box's edges. The browser's own glyph bounds are rounded to whole
  // pixels, so draw the label 8x larger on a scratch canvas and find the
  // inked columns.
  const zoom = 8
  const sheet = document.createElement('canvas')
  const pen = sheet.getContext('2d', { willReadFrequently: true })
  const letters = (el: Element) => {
    range.selectNodeContents(el)
    const label = range.getBoundingClientRect().width
    const text = (el.textContent ?? '').trim()
    const none = { label, before: 0, after: 0 }
    if (!pen || !text) return none
    const box = getComputedStyle(el)
    const size = parseFloat(box.fontSize) * zoom
    const font = `${box.fontStyle} ${box.fontWeight} ${size}px ${box.fontFamily}`
    pen.font = font
    const advance = pen.measureText(text).width
    sheet.width = Math.ceil(advance + 2 * size)
    sheet.height = Math.ceil(2 * size)
    pen.font = font
    pen.textBaseline = 'middle'
    pen.fillText(text, size, size)
    const { data } = pen.getImageData(0, 0, sheet.width, sheet.height)
    const inked = (x: number) => {
      for (let y = 0; y < sheet.height; y++)
        if (data[(y * sheet.width + x) * 4 + 3] > 32) return true
      return false
    }
    let first = 0
    while (first < sheet.width && !inked(first)) first++
    if (first === sheet.width) return none
    let last = sheet.width
    while (!inked(last - 1)) last--
    return {
      label,
      before: (first - size) / zoom,
      after: (size + advance - last) / zoom,
    }
  }
  // A box `width` wide with its label centred on its letters.
  const centred = (el: Element, width: number) => {
    const { label, before, after } = letters(el)
    const border = parseFloat(getComputedStyle(el).borderLeftWidth) || 0
    const pad = Math.max(0, (width - label + after - before) / 2 - border)
    return `width:${width}px;padding-left:${pad.toFixed(2)}px;padding-right:0;justify-content:flex-start`
  }
  // Doubled to outrank the CSS fallback in styles.css, wherever it loads.
  let rules = `.nav-row.nav-row{padding-left:${left / dpr}px;padding-right:${right / dpr}px}`
  row.querySelectorAll('[data-nav-cells] > *').forEach((link, i) => {
    rules += `[data-nav-cells][data-nav-cells]>:nth-child(${i + 1}){${centred(link, fit(link, cell))}}`
  })
  // Install's width comes from its usual padding, not the one set here.
  const install = row.querySelector('[data-nav-install]')
  if (install)
    rules += `[data-nav-install][data-nav-install]{${centred(install, fit(install, 26 * dpr))}}`
  // The page's content column follows the bar: it starts where the logo
  // itself starts and ends where Install ends. Measured from the logo's
  // link, whose width doesn't depend on these rules.
  const link = row.querySelector('.nav-mark')
  const mark = link?.firstElementChild
  if (link && mark) {
    const inside =
      ((link.getBoundingClientRect().width -
        mark.getBoundingClientRect().width) *
        dpr) /
      2
    rules += `.mx-auto.max-w-6xl:not(.nav-row){max-width:none;padding-left:${(left + inside) / dpr}px;padding-right:${right / dpr}px}`
  }
  const text = `@media (width >= 64rem){${rules}}`
  if (style.textContent !== text) style.textContent = text
}

/** fitNavToGrid, inline as the header's last child, so the bar is laid on
 *  the grid before the browser first paints it. */
export const navFitScript = `try{(${fitNavToGrid})()}catch(e){}`
