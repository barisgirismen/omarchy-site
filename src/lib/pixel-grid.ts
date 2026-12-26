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
 * this size (see fitPitch). Self-contained, since the inline scripts carry
 * its source.
 */
export function fitCell(width: number, dpr: number) {
  return Math.max(
    1,
    Math.round((Math.min((width / dpr - 48) * 0.88, 896) * dpr) / 81),
  )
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

/** The root rule the head style carries: --dpr, the columns' pitch as
 *  --pxc-fit and the rows' height as --pxr-fit, in CSS px. */
export function gridRule(
  across: number,
  dpr: number,
  fit: typeof fitCell,
  pitch: typeof fitPitch,
) {
  const cell = fit(across, dpr)
  return `:root{--dpr:${dpr};--pxc-fit:${pitch(across, cell) / dpr}px;--pxr-fit:${cell / dpr}px}`
}

/**
 * Publishes devicePixelRatio as --dpr and the field's lattice (see
 * gridRule) before first paint, for the CSS that sizes the hero's cells
 * (--pxc and --pxr in styles.css). Keeps them current through window
 * resizes, browser zoom and moves between screens.
 */
export const pixelDprScript = `(function(){var s=document.querySelector('style[data-astro-transition-persist="${PIXEL_DPR_STYLE}"]');if(!s)return;var f=${fitCell},p=${fitPitch},g=${gridRule},d,w,q;function u(){var n=window.devicePixelRatio||1,x=Math.round(document.documentElement.clientWidth*n);if(n!==d){if(q)q.removeEventListener('change',u);q=matchMedia('(resolution: '+n+'dppx)');q.addEventListener('change',u)}if(n===d&&x===w)return;d=n;w=x;s.textContent=g(x,n,f,p)}u();addEventListener('resize',u)})()`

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
  if (style) {
    const next = rule(across, dpr, fit, pitch)
    if (style.textContent !== next) style.textContent = next
  }
  const box = section.getBoundingClientRect()
  const word = slot.getBoundingClientRect()
  if (!cols || !rows || word.width < 1) return
  const ch = fit(across, dpr)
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
  const high = Math.round(document.documentElement.clientHeight * dpr)
  if (box.height * dpr <= high + 0.5) return
  const below = Math.round((box.bottom - word.top - dy) * dpr)
  const grow = (ch - (below % ch)) % ch
  if (grow) {
    section.style.paddingBottom = `${grow / dpr}px`
    section.style.minHeight = `calc(100svh + ${grow / dpr}px)`
  }
}

/** fitHeroToGrid, inline as the hero section's last child, so the server-
 *  drawn word is placed before the browser first paints it, and again once
 *  the web fonts are in, since the callout's and buttons' widths follow
 *  their text. A client navigation runs it too late for that, so
 *  Base.astro also runs fitHeroToGrid on astro:after-swap. */
export const pixelFitScript = `try{(function(s,f){f();if(document.fonts&&document.fonts.status!=='loaded')document.fonts.ready.then(f)})(document.currentScript.parentElement,function(){(${fitHeroToGrid})(document.currentScript?document.currentScript.parentElement:document.querySelector('[data-hero-sentinel]'),${fitCell},${fitPitch},${gridRule})})}catch(e){}`
