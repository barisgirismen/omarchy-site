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
 * never jumps between sizes while a window is resized. It's the rows'
 * height; across, the window is shared out over whole columns of about
 * this size (see fitPitch), and the bottom edge cuts through a row.
 *
 * Given the window's `height` too, a size up to a tenth either way takes
 * over when it divides both exactly, so a window the size of a common
 * screen (1920x1080, 2560x1440, 1440x900) is whole, square cells edge to
 * edge, with no cut row. Of two that fit, the nearer wins, then the
 * smaller, which keeps the word inside its 896 px. Any other window keeps
 * the usual size, so a resize only changes it on those exact sizes.
 * Self-contained, since the inline scripts carry its source.
 */
export function fitCell(width: number, dpr: number, height?: number) {
  const cell = Math.max(
    1,
    Math.round((Math.min((width / dpr - 48) * 0.88, 896) * dpr) / 81),
  )
  if (!height || (width % cell) + (height % cell) === 0) return cell
  let best = cell
  for (let c = Math.round(cell * 0.9); c <= Math.round(cell * 1.1); c++) {
    if (c < 1 || width % c || height % c) continue
    const nearer = Math.abs(c - cell) - Math.abs(best - cell)
    if (best === cell || nearer < 0 || (nearer === 0 && c < best)) best = c
  }
  return best
}

/** The window's height in device px, for fitCell. */
export function viewportHeight(dpr: number) {
  return Math.round(document.documentElement.clientHeight * dpr)
}

/** The window's width in device px, for fitCell and fitPitch. */
export function viewportWidth(dpr: number) {
  return Math.round(document.documentElement.clientWidth * dpr)
}

/**
 * The columns' pitch, in device px, for a field `across` device px wide
 * with `cell` px rows: the width shared out over as many whole columns as
 * fit, so the field runs edge to edge with a whole column at either end.
 * Whole cells rarely divide a window, so the pitch is usually a fraction
 * over the cell, and each column is drawn from one whole device px to the
 * next: at 11.03 px most columns are 11 px and about one in thirty is 12.
 * Self-contained, since the inline scripts carry its source.
 */
export function fitPitch(across: number, cell: number) {
  return across / Math.max(1, Math.floor(across / cell))
}

/** The root rule the head style carries, for a window `across` by `high`
 *  device px: --dpr, the columns' pitch as --pxc-fit and the rows' height
 *  as --pxr-fit, in CSS px. */
export function gridRule(
  across: number,
  high: number,
  dpr: number,
  fit: typeof fitCell,
  pitch: typeof fitPitch,
) {
  const cell = fit(across, dpr, high)
  return `:root{--dpr:${dpr};--pxc-fit:${pitch(across, cell) / dpr}px;--pxr-fit:${cell / dpr}px}`
}

/**
 * Publishes devicePixelRatio as --dpr and the field's lattice (see
 * gridRule) before first paint, for the CSS that sizes the hero's cells
 * (--pxc and --pxr in styles.css). Keeps them current through window
 * resizes, browser zoom and moves between screens.
 */
export const pixelDprScript = `(function(){var s=document.querySelector('style[data-astro-transition-persist="${PIXEL_DPR_STYLE}"]');if(!s)return;var f=${fitCell},p=${fitPitch},g=${gridRule},d,w,h,q;function u(){var n=window.devicePixelRatio||1,e=document.documentElement,x=Math.round(e.clientWidth*n),y=Math.round(e.clientHeight*n);if(n!==d){if(q)q.removeEventListener('change',u);q=matchMedia('(resolution: '+n+'dppx)');q.addEventListener('change',u)}if(n===d&&x===w&&y===h)return;d=n;w=x;h=y;s.textContent=g(x,y,n,f,p)}u();addEventListener('resize',u)})()`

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
 * - The lattice comes from fitCell and fitPitch, for the hero's own
 *   width, and is written to the head style, so the header's cells agree.
 *   Its columns run from the left edge to the right one.
 * - Across, the content column moves onto that lattice: at most half a
 *   cell at 1x and 2x, a little more where a CSS px is several device px
 *   (see snap).
 * - Down, it moves the same way so the top row is whole. A hero the
 *   window's height stays that height (the field fits its bottom rows to
 *   it); one its content makes taller grows, by under a cell, until its
 *   bottom row is whole too.
 *
 * Works in device px, rounding the moves to whole CSS px, where engines
 * paint the server-drawn word, so it lands on the canvas's pixels.
 *
 * Runs before first paint from pixelFitScript, and again whenever the
 * field measures. Self-contained, since pixelFitScript inlines its source;
 * the lattice's pieces come in as arguments for the same reason.
 */
export function fitHeroToGrid(
  section: HTMLElement,
  fit: typeof fitCell,
  pitch: typeof fitPitch,
  rule: typeof gridRule,
) {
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
  const across = Math.round(section.getBoundingClientRect().width * dpr)
  const high = Math.round(document.documentElement.clientHeight * dpr)
  if (style) {
    const next = rule(across, high, dpr, fit, pitch)
    if (style.textContent !== next) style.textContent = next
  }
  const box = section.getBoundingClientRect()
  const word = slot.getBoundingClientRect()
  if (!cols || !rows || word.width < 1) return
  // The same lattice the head style carries, the window's height and all.
  const ch = fit(across, dpr, high)
  const cw = pitch(across, ch)
  // The lattice line nearest `at`, counting whole cells from `start`, that
  // is also a whole CSS px, since that's where the word can be painted. At
  // 3x a CSS px is 3 device px, so only every third line qualifies; the
  // nearest of those is at most a few cells away. Where none is exact (a
  // zoom, or columns a fraction over a whole px) it's the closest, and the
  // canvas, drawing on the lattice itself, takes the word from there.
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
  const left = snap((word.left - box.left) * dpr, 0, cw)
  const dx = Math.round(left / dpr) - (word.left - box.left)
  const top = snap((word.top - box.top) * dpr, 0, ch)
  const dy = Math.round(top / dpr) - (word.top - box.top)
  column.style.left = `${dx}px`
  column.style.top = `${dy}px`
  // The callout above the word and the buttons below it (data-hero-fit,
  // their height in rows) are whole cells too, as the music card is: as
  // many whole columns as each needs, then moved onto the nearest lines
  // (by translate, so the layout keeps its place), the buttons keeping
  // their two-column gap. On wide windows only, where the hero's spacing
  // is in cells; narrower, they keep their own sizes.
  const fits = [...section.querySelectorAll<HTMLElement>('[data-hero-fit]')]
  for (const el of fits) {
    for (const prop of [
      'width',
      'height',
      'translate',
      'paddingLeft',
      'paddingRight',
    ] as const)
      el.style[prop] = ''
  }
  if (fits.length && matchMedia('(width >= 64rem)').matches) {
    const line = (k: number) => Math.round(k * cw)
    const natural = fits.map((el) => el.getBoundingClientRect().width)
    const cols = fits.map((el) => {
      const n = Math.ceil((el.getBoundingClientRect().width * dpr) / cw - 0.01)
      el.style.height = `${(Number(el.dataset.heroFit) * ch) / dpr}px`
      el.style.width = `${(n * cw) / dpr}px`
      return n
    })
    // The column each starts on, from its left: the nearest line, or for a
    // button after another, two columns past it. Read right to left, the
    // first is the right one and lines up by its right edge, and the next
    // goes two columns to its left.
    const rtl = getComputedStyle(section).direction === 'rtl'
    const from: number[] = []
    fits.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const x = ((rtl ? r.right : r.left) - box.left) * dpr
      const after = i > 0 && fits[i - 1] === el.previousElementSibling
      if (rtl)
        from[i] = (after ? from[i - 1] - 2 : Math.round(x / cw)) - cols[i]
      else from[i] = after ? from[i - 1] + cols[i - 1] + 2 : Math.round(x / cw)
      el.style.width = `${(line(from[i] + cols[i]) - line(from[i])) / dpr}px`
    })
    // What the whole columns add goes half to each side, the odd px to the
    // text's, so the icon side keeps the padding its own class sets (an
    // icon's edge reads further out than a letter's, so it has less). The
    // classes give the left and right of a left-to-right button, so read
    // right to left, where the icon is on the other side, they trade places.
    fits.forEach((el, i) => {
      const extra = el.getBoundingClientRect().width - natural[i]
      const box = getComputedStyle(el)
      const iconFirst = el.firstElementChild?.tagName.toLowerCase() === 'svg'
      const half = Math.floor(extra / 2)
      const start = `${parseFloat(box.paddingLeft) + (iconFirst ? half : extra - half)}px`
      const end = `${parseFloat(box.paddingRight) + (iconFirst ? extra - half : half)}px`
      el.style.paddingLeft = rtl ? end : start
      el.style.paddingRight = rtl ? start : end
    })
    fits.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const y = (r.top - box.top) * dpr
      const x = line(from[i]) - (r.left - box.left) * dpr
      el.style.translate = `${x / dpr}px ${(Math.round(y / ch) * ch - y) / dpr}px`
    })
  }
  // A hero the window's height stays that height, and the rows below its
  // word share out what's left (HeroPixelField). One its content makes
  // taller than the window already runs past the fold, so it grows, by
  // under a cell, until its bottom row is whole. The growth is padding
  // plus a matching min-height, so the flex spacers don't give it back by
  // moving the content.
  if (box.height * dpr > high + 0.5) {
    const below = Math.round((box.bottom - word.top - dy) * dpr)
    const grow = (ch - (below % ch)) % ch
    if (grow) {
      section.style.paddingBottom = `${grow / dpr}px`
      section.style.minHeight = `calc(100svh + ${grow / dpr}px)`
    }
  }
  // The music card sits on these rows, and its inline script ran before
  // the hero was on the page (musicFitScript).
  ;(window as { __fitMusic?: () => void }).__fitMusic?.()
}

/** fitHeroToGrid, inline as the hero section's last child, so the server-
 *  drawn word is placed before the browser first paints it, and again once
 *  the web fonts are in, since the callout's and buttons' widths follow
 *  their text. A client navigation runs it too late for that, so
 *  Base.astro also runs fitHeroToGrid on astro:after-swap. */
export const pixelFitScript = `try{(function(s,f){f();if(document.fonts&&document.fonts.status!=='loaded')document.fonts.ready.then(f)})(document.currentScript.parentElement,function(){(${fitHeroToGrid})(document.currentScript?document.currentScript.parentElement:document.querySelector('[data-hero-sentinel]'),${fitCell},${fitPitch},${gridRule})})}catch(e){}`

/** The head <style> fitNavToGrid writes the navbar's grid rules into,
 *  persisted across client navigation like PIXEL_DPR_STYLE. */
export const NAV_GRID_STYLE = 'nav-grid'

/**
 * Lays the desktop navbar on the hero's pixel grid, so every item's edges
 * fall on cell lines. styles.css sizes the items in cells (icons 3x3, rows
 * 3 tall, gaps whole cells, the row two cells down from the top); what CSS
 * can't do is written here, into the persisted <style>:
 *
 * - The row starts and ends on grid lines: the lattice the hero's cells
 *   are drawn on runs from the window's left edge to its right one, its
 *   columns the width shared out (fitPitch), each line on a whole device
 *   px. The ends are the nearest lines to where the
 *   centred, 1152 px container would put them.
 * - The links are placed by their letters: from the logo to News, and
 *   from each link to the next, it's two cells from the last letter to the
 *   first, everywhere. Each link's box runs between the grid lines nearest
 *   the middle of those gaps. Install is its label plus its 12 px padding
 *   and border, rounded up to whole cells, and centred on its letters (a
 *   font leaves a little more blank space before some letters than after
 *   others). A longer translation still fits.
 * - The page's content column follows the bar, so the page lines up with
 *   what you see in it: its left edge is the logo's left edge and its
 *   right edge is Install's.
 * - On a window wide enough that the logo and links fit in the space left
 *   of the content, and the icons and Install in the space right of it,
 *   the two groups move out to the window's edges instead. Both or
 *   neither, so the bar never sits half in and half out. Split, it sets
 *   --nav-split-left, --nav-split-right and --nav-split-icons, so layouts
 *   that run to the window's edges can line up with it too.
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
  // The inline script runs before the header can listen for resizes.
  const island = document.currentScript
    ?.closest('header')
    ?.closest('astro-island[ssr]')
  if (island) {
    window.addEventListener('resize', fitNavToGrid)
    island.addEventListener(
      'astro:hydrate',
      () => window.removeEventListener('resize', fitNavToGrid),
      { once: true },
    )
  }
  const dpr = window.devicePixelRatio || 1
  // A column's width across, a fraction over a whole px as often as not;
  // each line is on the whole device px the field draws it on.
  const cell = parseFloat(getComputedStyle(row).getPropertyValue('--pxc')) * dpr
  if (!(cell > 0)) return
  const across = Math.round(header.getBoundingClientRect().width * dpr)
  const inset = Math.max(24, (across / dpr - 1104) / 2) * dpr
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
    if (!label || !pen || !text) return none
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
  let rules = ''
  const width = (el: Element | null) =>
    el ? el.getBoundingClientRect().width * dpr : 0
  // Grid line k, counted from the window's left edge, on the whole device
  // px the field draws it on. Every edge below is one of these, so a box's
  // edges land on the field's lines exactly rather than a fraction off, as
  // sizes in CSS (a column is a fraction over a whole px as often as not)
  // would leave them.
  const at = (k: number) => Math.round(k * cell)
  const columns = Math.round(across / cell)
  const link = row.querySelector('.nav-mark')
  const links = [...row.querySelectorAll('[data-nav-cells] > *')]
  // The links are placed by their letters, so the space from the logo to
  // News's first letter and from each link's last letter to the next one's
  // first is the same everywhere: the logo's own inset (below). Centring each
  // label in a box of whole cells instead left every gap a different size,
  // since a label is rarely whole cells wide (a mono letter is 0.6em, 8.4 px
  // at 14 px, against a 10 or 11 px cell). Each link's box, its hover fill,
  // still runs from grid line to grid line: the line nearest the middle of the
  // gap on either side, so the label sits at most half a cell off centre in
  // it. The logo is two cells from line `k`, then the row's one-cell gap, then
  // the links.
  // The logo's square is as far in from the window's left edge as it is
  // down from its top: a row and a half, centred on the row, in whole
  // device px. Half a row of an odd number of px (11) isn't whole, so the
  // mark is set that far down rather than centred by the flexbox, which put
  // it on the half px (16.5 down, 16 in).
  const rowPx = Math.round(
    parseFloat(getComputedStyle(row).getPropertyValue('--pxr')) * dpr,
  )
  const edge = Math.round(rowPx * 1.5)
  rules += `.nav-row .nav-mark.nav-mark{align-items:flex-start;justify-content:flex-start}.nav-row .nav-mark.nav-mark>:first-child{margin-top:${(edge - rowPx) / dpr}px}`
  // The gaps are that same space, so the logo's inset from the corner, the
  // space to News and the space between links are one size.
  const gap = edge
  const measured = links.map((item) => ({
    item,
    ...letters(item),
    border: parseFloat(getComputedStyle(item).borderLeftWidth) || 0,
  }))
  // Each link's box, which only shows as its focus ring, hugs its label:
  // `hug` px from its edges to the first and last letter's ink, the same
  // on every link and on both sides. Its margin makes up the rest of the
  // gap, so the letters stay where the grid puts them. The row still ends
  // on the grid line past the last link (`end`), for the split below.
  const hug = Math.min(8, gap / 2 / dpr - 2.5)
  const leftRow = (k: number) => {
    let css = `.nav-row .nav-mark.nav-mark{width:${(at(k + 2) - at(k)) / dpr}px;margin-right:${(at(k + 3) - at(k + 2)) / dpr}px}`
    let start = k + 3
    let reached = at(start)
    let ink = at(k + 2) + gap
    measured.forEach(({ label, before, after, border }, i) => {
      const end = ink + (label - before - after) * dpr
      const next = Math.max(
        Math.ceil(end / cell - 0.001),
        Math.round((end + gap / 2) / cell),
      )
      const boxLeft = ink - hug * dpr
      const boxRight = end + hug * dpr
      const pad = Math.max(0, hug - before - border)
      css += `[data-nav-cells][data-nav-cells]>:nth-child(${i + 1}){margin-left:${((boxLeft - reached) / dpr).toFixed(2)}px;width:${((boxRight - boxLeft) / dpr).toFixed(2)}px;padding-left:${pad.toFixed(2)}px;padding-right:0;justify-content:flex-start}`
      reached = boxRight
      start = next
      ink = end + gap
    })
    return { css, end: start }
  }
  // The icons are three cells square and Install its label plus its 12 px
  // padding and border, rounded up to whole cells, with a cell between
  // them, all counted back from line `k` at the row's right end. Install
  // is no narrower than its min-width (SiteHeader.tsx) either: a short
  // label (설치, نصب) under it would leave the box wider than its cells,
  // pushing the icons off their lines and the label off centre.
  const icons = [...row.querySelectorAll('.nav-icons > :is(a, button)')]
  const install = row.querySelector('[data-nav-install]')
  const installWidth = install
    ? Math.max(
        fit(install, 26 * dpr),
        parseFloat(getComputedStyle(install).minWidth) || 0,
      )
    : 0
  const installCells = Math.ceil((installWidth * dpr) / cell - 0.001)
  const rightRow = (k: number) => {
    let css = ''
    let from = k
    if (install) {
      css += `[data-nav-install][data-nav-install]{${centred(install, (at(from) - at(from - installCells)) / dpr)}}`
      from -= installCells
      css += `.nav-row .nav-install.nav-install{margin-left:${(at(from) - at(from - 1)) / dpr}px}`
      from -= 1
    }
    // Counted among the icons alone, not among every child of their row:
    // an open popup's focus guards are spans that come and go beside its
    // button, and counted in, they moved each width onto another icon
    // once the popup closed, if the bar was fitted while it was open (the
    // language menu loads fonts for its names, which fits it again).
    for (let i = icons.length - 1; i >= 0; i--) {
      css += `.nav-row .nav-icons.nav-icons>:nth-child(${i + 1} of :is(a,button)){width:${(at(from) - at(from - 3)) / dpr}px}`
      from -= 3
    }
    return { css, start: from }
  }
  // The page's content column follows the bar: it starts where the logo
  // itself starts and ends where Install ends. Measured from the logo's
  // link, whose width doesn't depend on these rules.
  const mark = link?.firstElementChild
  // The mark sits at its link's left edge (above), not centred in it, so
  // the logo itself starts where its link does.
  const inside = 0
  const kLeft = Math.round(inset / cell)
  const kRight = Math.round((across - inset) / cell)
  const left = at(kLeft)
  const right = across - at(kRight)
  if (link && mark)
    // As variables too, for layouts that run to the window's edges and
    // keep their content between the same two lines (the rails, styles.css).
    rules += `.mx-auto.max-w-6xl:not(.nav-row){max-width:none;padding-left:${(left + inside) / dpr}px;padding-right:${right / dpr}px}:root{--page-left:${(left + inside) / dpr}px;--page-right:${right / dpr}px}`
  // On a wide window the two groups move out to the window's edges, on grid
  // lines. Install sits one cell from the right edge, the space it has
  // above it: the grid ends at that edge, so that's a line. The logo sits
  // on the line nearest the space it has to News, at least a cell in, so
  // the end of the row looks no tighter than the row. But only when the
  // left group, with the cell of its background past it (below), fits in
  // the space left of the content, and the right group in the space right
  // of it. Both move or neither does, and the content column stays put.
  const kEdge = 2
  const kEdgeRight = columns - 1
  const edgeRight = across - at(kEdgeRight)
  const narrowLeft = leftRow(kLeft)
  const narrowRight = rightRow(kRight)
  const leftGroup = at(narrowLeft.end) - at(kLeft)
  const rightGroup = at(kRight) - at(narrowRight.start)
  // Tested against the unrounded inset, with the most the snapping can add
  // (the logo's line is at most a cell past the gap to News, the content's
  // edge at most half a cell inside the inset), so the test only flips once
  // as the window widens, however the grid's start moves.
  const wide =
    gap + cell + leftGroup + cell + cell / 2 <= inset &&
    edgeRight + rightGroup + cell + cell / 2 <= inset
  // The hero's field reads this: with the bar split it runs right up to
  // the top of the window, dark only over the groups' boxes.
  header.toggleAttribute(
    'data-nav-split',
    wide && window.matchMedia('(width >= 64rem)').matches,
  )
  const leftLaid = wide ? leftRow(kEdge) : narrowLeft
  const rightLaid = wide ? rightRow(kEdgeRight) : narrowRight
  rules += leftLaid.css + rightLaid.css
  const rowLeft = wide ? edge : left
  const rowRight = wide ? edgeRight : right
  // How far inside its box the first icon's glyph starts, in device px.
  const firstIcon = icons[0]
  const iconInside = firstIcon
    ? (width(firstIcon) - width(firstIcon.querySelector('svg'))) / 2
    : 0
  if (wide) {
    const header = 'header.pixel-container'
    const bar = `${header}>div:first-child`
    const surface =
      'background-color:color-mix(in srgb,var(--nav-ground,var(--color-bg)) calc(var(--nav-surface,0)*var(--nav-fill,1)*var(--nav-wash)),transparent);backdrop-filter:blur(calc(var(--nav-surface,0)*12px))'
    rules +=
      `${header}{pointer-events:none}` +
      `${bar}{--nav-wash:0%;position:relative;isolation:isolate;pointer-events:none;background-color:transparent!important;background-image:none!important;backdrop-filter:none!important}` +
      `${bar}>.nav-row>*{pointer-events:auto}` +
      `${bar}::before,${bar}::after{content:'';position:absolute;top:0;bottom:0;z-index:-1;pointer-events:auto;${surface}}` +
      `${bar}::before{left:0;width:${at(leftLaid.end + 1) / dpr}px}` +
      `${bar}::after{right:0;width:${(across - at(rightLaid.start - 1)) / dpr}px}` +
      `[data-nav-under][data-nav-under]::before,[data-nav-under][data-nav-under]::after{content:'';position:absolute;top:0;bottom:0;background-color:transparent;backdrop-filter:blur(12px)}` +
      `[data-nav-under][data-nav-under]::before{left:0;right:auto;width:${at(leftLaid.end + 1) / dpr}px}` +
      `[data-nav-under][data-nav-under]::after{left:auto;right:0;width:${(across - at(rightLaid.start - 1)) / dpr}px}` +
      // The logo and Install answer out to the window's edges, so the
      // panel past each is theirs. Tripled to outrank styles.css.
      `.nav-row .nav-mark.nav-mark.nav-mark::after{left:${-edge / dpr}px}` +
      `.nav-row .nav-icons [data-nav-install][data-nav-install]::before{right:${-edgeRight / dpr - 1}px}` +
      // Only while the bar is split: where the first icon's glyph starts,
      // from the right edge (for the manual's side columns' width), and
      // the logo's start again, as the inset its side lists keep from the
      // column's divider, matching theirs from the window's edge.
      `:root{--nav-split-icons:${(across - at(rightLaid.start) - iconInside) / dpr}px;--nav-split-inset:${(edge + inside) / dpr}px}`
  }
  // Layouts line up with the bar through these, split or not: where the
  // logo itself starts (inside its square), and where Install ends, from
  // the right edge. The manual's and the directories' side columns sit
  // under them, so on a window too narrow to split the bar they move in
  // with it rather than keeping to the window's edges.
  rules += `:root{--nav-split-left:${(rowLeft + inside) / dpr}px;--nav-split-right:${rowRight / dpr}px}`
  // Doubled to outrank the CSS fallback in styles.css, wherever it loads.
  rules =
    `.nav-row.nav-row{column-gap:0;padding-left:${rowLeft / dpr}px;padding-right:${rowRight / dpr}px}` +
    rules
  const text = `@media (width >= 64rem){${rules}}`
  if (style.textContent !== text) style.textContent = text
}

/** fitNavToGrid, inline as the header's last child, so the bar is laid on
 *  the grid before the browser first paints it, and again once the web
 *  fonts are in: the links and Install are placed by their letters, which
 *  until then are the fallback's, and the header's own listener for font
 *  loads isn't there until it hydrates. */
export const navFitScript = `try{const f=${fitNavToGrid};f();if(document.fonts&&document.fonts.status!=='loaded')document.fonts.ready.then(f)}catch(e){}`

/**
 * Puts the music card (MusicControl) on the hero's grid: five rows tall,
 * its cover five rows square, as many whole columns wide as its text needs,
 * and two cells in from the window's left and bottom edges, so with the
 * page at the top every edge is a grid line. The lattice is the one the
 * field draws: columns of --pxc-fit from the left edge, rows of --pxr-fit.
 *
 * The columns run edge to edge, but the window's bottom edge cuts a row. A
 * cut row at least half a cell high reads as a cell, so it counts as one
 * of the two; a thinner sliver doesn't, so two whole rows follow it. That
 * way the card looks two cells from both edges whatever the window's size.
 * Self-contained, since musicFitScript inlines its source.
 */
export function fitMusicCard(el: HTMLElement) {
  const cover = el.firstElementChild as HTMLElement | null
  if (!cover) return
  for (const prop of ['width', 'height', 'left', 'bottom'] as const)
    el.style[prop] = ''
  cover.style.width = ''
  cover.style.height = ''
  if (!matchMedia('(width >= 40rem)').matches) return
  const dpr = window.devicePixelRatio || 1
  const root = getComputedStyle(document.documentElement)
  const pitch = parseFloat(root.getPropertyValue('--pxc-fit')) * dpr
  const cell = Math.round(parseFloat(root.getPropertyValue('--pxr-fit')) * dpr)
  if (!(pitch > 0) || !(cell > 0)) return
  const high = Math.round(document.documentElement.clientHeight * dpr)
  // Columns k and k + n, on the whole device px the field draws them on.
  const at = (k: number) => Math.round(k * pitch)
  // The cover fills the card's height and is as wide as its five rows are
  // tall, up to the column line nearest that; the card's own 1px border is
  // inside that.
  el.style.height = `${(5 * cell) / dpr}px`
  cover.style.height = '100%'
  const coverCols = Math.max(1, Math.round((5 * cell) / pitch))
  cover.style.width = `${(at(2 + coverCols) - at(2)) / dpr - 1}px`
  const natural = el.getBoundingClientRect().width * dpr
  const cols = Math.ceil(natural / pitch - 0.01)
  el.style.width = `${(at(2 + cols) - at(2)) / dpr}px`
  el.style.left = `${at(2) / dpr}px`
  // Two rows up from the bottom edge, a cut row of half or more counting
  // as one. A hero the window's height has whole rows down to its bottom
  // edge instead (HeroPixelField keeps its last rows steady for this), so
  // the card is two of them up from that edge.
  const hero = document.querySelector<HTMLElement>('[data-hero-sentinel]')
  const box = hero?.getBoundingClientRect()
  if (hero && box && Math.abs(box.height * dpr - high) < 1) {
    el.style.bottom = `${(2 * cell) / dpr}px`
    return
  }
  const cut = high % cell
  el.style.bottom = `${(cut + (cut * 2 >= cell ? 1 : 2) * cell) / dpr}px`
}

/**
 * fitMusicCard, inline right after the server-rendered card, so it's on the
 * grid before the browser first paints it rather than jumping there when
 * the island hydrates. Its width follows its text, so if the web fonts
 * aren't in yet the card waits for them hidden, and appears at its size.
 */
export const musicFitScript = `try{(function(c){var f=${fitMusicCard},d=document.fonts;window.__fitMusic=function(){f(c)};f(c);if(d&&d.status!=='loaded'){c.style.visibility='hidden';d.ready.then(function(){f(c);c.style.visibility=''})}})(document.currentScript.previousElementSibling)}catch(e){}`
