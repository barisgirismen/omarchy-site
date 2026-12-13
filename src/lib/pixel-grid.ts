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

/** The head <style> pixelDprScript writes --dpr into. Server-rendered and
 *  persisted across client navigation, which replaces the root element's
 *  attributes and every head element the next page doesn't also carry. */
export const PIXEL_DPR_STYLE = 'pixel-dpr'

/**
 * Publishes devicePixelRatio as --dpr before first paint, for the CSS that
 * sizes the hero's cells to whole device pixels (--pxc in styles.css), and
 * keeps it current through browser zoom and moves between screens.
 */
export const pixelDprScript = `(function(){var s=document.querySelector('style[data-astro-transition-persist="${PIXEL_DPR_STYLE}"]');if(!s)return;var d,q;function u(){var n=window.devicePixelRatio||1;if(n===d)return;d=n;s.textContent=':root{--dpr:'+n+'}';if(q)q.removeEventListener('change',u);q=matchMedia('(resolution: '+n+'dppx)');q.addEventListener('change',u)}u();addEventListener('resize',u)})()`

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
