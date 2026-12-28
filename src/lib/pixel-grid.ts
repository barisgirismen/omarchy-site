/**
 * The hero's pixel grid, in device pixels, for a field `across` by `down` of
 * them. Rows are a whole number of pixels tall. Columns share out the width
 * from edge to edge, so where it doesn't divide, about one in thirty is drawn
 * a pixel wider.
 */
export function fitCells(across: number, down: number, dpr: number) {
  // The 81 cells of the word take 88% of the padded window, up to 896px.
  const word = Math.min((across / dpr - 48) * 0.88, 896) * dpr
  const usual = Math.max(1, Math.round(word / 81))
  let row = usual
  // The nearest size within a tenth that divides the window both ways wins:
  // 10px, not 11, at 1920x1080.
  const min = Math.round(usual * 0.9)
  for (let off = Math.round(usual / 10); off >= 0; off--)
    for (const size of [usual + off, usual - off])
      if (size >= min && across % size === 0 && down % size === 0) row = size
  return { row, col: across / Math.max(1, Math.floor(across / row)) }
}

/**
 * Keeps --pxc-fit and --pxr-fit on the root, a cell's width and height, and
 * puts each hero on the grid. Runs from the head, before the first paint, so
 * it can't use anything outside itself.
 */
export function pixelGrid(fit: typeof fitCells) {
  const root = document.documentElement
  const sheet = new CSSStyleSheet()
  document.adoptedStyleSheets.push(sheet)
  const publish = (
    el: HTMLElement,
    cell: ReturnType<typeof fitCells>,
    dpr: number,
  ) => {
    el.style.setProperty('--pxc-fit', `${cell.col / dpr}px`)
    el.style.setProperty('--pxr-fit', `${cell.row / dpr}px`)
  }

  /** The split bar's two panels, in columns, or none when it's one bar. */
  let panels: { left: number; right: number } | undefined

  /**
   * Fits the desktop bar's labels. Every gap from one label's last letter to
   * the next one's first is the logo's own distance from the corner. Where
   * both groups fit beside the page's content, the bar splits in two.
   */
  const fitNav = () => {
    panels = undefined
    sheet.replaceSync('')
    const header = document.querySelector('header')
    if (header && matchMedia('(width >= 64rem)').matches) {
      const dpr = devicePixelRatio
      const across = root.clientWidth * dpr
      const { row, col } = fit(
        Math.round(across),
        Math.round(root.clientHeight * dpr),
        dpr,
      )
      const edge = Math.round(row * 1.5) / dpr
      const links = [...header.querySelectorAll('[data-nav-links] > *')]
      const install = header.querySelector('[data-nav-install]')!
      // The space a font leaves before a label's first letter and after its
      // last, from a drawing 8 times as large, as Safari can't measure it.
      const pen = document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true })!
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(links[0])
      const size = parseFloat(fontSize) * 8
      const font = `${fontWeight} ${size}px ${fontFamily}`
      const blank = (text: string) => {
        pen.font = font
        const advance = pen.measureText(text).width
        const width = Math.ceil(advance)
        pen.canvas.width = width
        pen.canvas.height = size * 2
        pen.font = font
        pen.fillText(text, 0, size * 1.4)
        const { data } = pen.getImageData(0, 0, width, size * 2)
        let [first, last] = [width, 0]
        for (let i = 3; i < data.length; i += 4)
          if (data[i] > 32) {
            const x = ((i - 3) / 4) % width
            first = Math.min(first, x)
            last = Math.max(last, x + 1)
          }
        return [first / 8, (advance - last) / 8]
      }
      const pad = edge / 2 - 2.5
      const pads = links.map((link, i) => {
        const [before, after] = blank(link.textContent)
        return `[data-nav-links]>:nth-child(${i + 1}){padding-inline:${pad - before}px ${pad - after}px}`
      })
      const wide = Math.ceil(
        (install.getBoundingClientRect().width * dpr) / col - 0.001,
      )
      sheet.replaceSync(
        `:root{--nav-edge:${edge}px}${pads.join('')}[data-nav-install]{width:${(wide * col) / dpr}px}`,
      )
      const end = links.at(-1)!.getBoundingClientRect().right
      const icons = header.querySelector('[data-nav-icons]')!
      const start = icons.getBoundingClientRect().left
      const icon = icons.querySelector('svg')!.getBoundingClientRect().left
      // Count the links from the logo, two columns wide, and leave
      // a column past each group.
      const left = Math.round(((end - pad - edge / 2) * dpr) / col) + 3
      const right = Math.round(across / col - (start * dpr) / col) + 1
      const page = document
        .querySelector('[data-manual-content]')
        ?.getBoundingClientRect()
      // Leave half a cell for rounding at the centered column's edges.
      const fits = page
        ? Math.max(left, right) * col <=
          Math.min(page.left, root.clientWidth - page.right) * dpr
        : Math.max((left - 0.5) * col + edge * dpr, (right + 0.5) * col) <=
          (across - 1104 * dpr) / 2
      if (fits) panels = { left, right }
      root.style.setProperty('--nav-left', `${(left * col) / dpr}px`)
      root.style.setProperty('--nav-right', `${(right * col) / dpr}px`)
      // Where the last link's letters end and the first icon starts, from
      // the window's edges, for the manual's columns.
      root.style.setProperty(
        '--nav-links-end',
        `${Math.ceil((end - pad) * dpr) / dpr}px`,
      )
      root.style.setProperty('--nav-icons-end', `${root.clientWidth - icon}px`)
    }
    root.toggleAttribute('data-nav-split', !!panels)
  }

  /**
   * Moves a hero's word onto the grid, and on wide windows its callout and
   * buttons, which are whole cells there. Returns the cell, and in cells from
   * the hero's top left corner, where the word starts and the buttons end.
   */
  const fitHero = (hero: HTMLElement) => {
    const word = hero.querySelector<HTMLElement>('[data-hero-cells]')!
    const column = word.closest<HTMLElement>('[data-hero-column]')!
    const buttons = hero.querySelector<HTMLElement>('[data-hero-cta]')!
    const dpr = devicePixelRatio
    const across = Math.round(hero.getBoundingClientRect().width * dpr)
    let cell = fit(across, Math.round(root.clientHeight * dpr), dpr)
    // The 404's word is wider, so on a narrow window its cells are smaller.
    const most = Math.floor(
      (across - 48 * dpr) / Number(word.dataset.heroCells),
    )
    if (most < cell.row)
      cell = { row: most, col: across / Math.floor(across / most) }
    publish(hero, cell, dpr)

    column.style.left = column.style.top = buttons.style.top = ''
    const from = hero.getBoundingClientRect()
    const leftOf = (el: Element) => el.getBoundingClientRect().left - from.left
    const nearest = (px: number, size: number) => Math.round((px * dpr) / size)
    /** Where a line of the grid is, on the whole device pixel it's drawn on. */
    const line = (count: number, size: number) => Math.round(count * size) / dpr

    // The browser paints the mask on whole CSS pixels. At a zoom, the
    // nearest grid line that lands on one can be a few cells away.
    const snap = (at: number, size: number) => {
      const near = nearest(at, size)
      for (const delta of [0, -1, 1, -2, 2, -3, 3]) {
        const px = ((near + delta) * size) / dpr
        if (Math.abs(px - Math.round(px)) < 0.001) return near + delta
      }
      return near
    }
    const x = leftOf(word)
    const y = word.getBoundingClientRect().top - from.top
    const left = snap(x, cell.col)
    const top = snap(y, cell.row)
    column.style.left = `${Math.round((left * cell.col) / dpr) - x}px`
    column.style.top = `${line(top, cell.row) - y}px`

    // Their block's bottom, since the intro moves the buttons themselves.
    const end = buttons.parentElement!.getBoundingClientRect().bottom - from.top
    const wide = matchMedia('(width >= 64rem)').matches
    const below = wide
      ? nearest(end, cell.row)
      : Math.ceil((end * dpr) / cell.row - 0.01)
    if (wide) buttons.style.top = `${line(below, cell.row) - end}px`

    for (const row of hero.querySelectorAll('[data-hero-line]')) {
      const items = [...row.children] as HTMLElement[]
      for (const item of items) item.style.width = item.style.left = ''
      if (!wide) continue
      const cols = items.map((item) =>
        Math.ceil((item.getBoundingClientRect().width * dpr) / cell.col - 0.01),
      )
      items.forEach((item, i) => {
        item.style.width = `${(cols[i] * cell.col) / dpr}px`
      })
      const xs = items.map(leftOf)
      const starts = xs.map(
        (at) => nearest(xs[0], cell.col) + nearest(at - xs[0], cell.col),
      )
      items.forEach((item, i) => {
        item.style.width = `${line(starts[i] + cols[i], cell.col) - line(starts[i], cell.col)}px`
      })
      items.forEach((item, i) => {
        item.style.left = `${line(starts[i], cell.col) - leftOf(item)}px`
      })
    }
    return { ...cell, left, top, below, panels }
  }

  const fitPage = () => {
    const dpr = devicePixelRatio
    const across = Math.round(root.clientWidth * dpr)
    publish(root, fit(across, Math.round(root.clientHeight * dpr), dpr), dpr)
    fitNav()
    document
      .querySelectorAll<HTMLElement>('[data-hero-sentinel]')
      .forEach(fitHero)
  }
  fitPage()
  addEventListener('resize', fitPage)
  document.fonts.addEventListener('loadingdone', fitPage)
  // Before an incoming page paints: its own scripts only run after that.
  document.addEventListener('astro:after-swap', fitPage)
  return { fitHero, fitNav }
}

declare global {
  interface Window {
    pixelGrid: ReturnType<typeof pixelGrid>
  }
}

export const pixelGridScript = `window.pixelGrid=(${pixelGrid})(${fitCells})`

/** The hero section's last child, to fit it before the first paint. */
export const fitHeroScript =
  'pixelGrid.fitHero(document.currentScript.parentElement)'

/**
 * A bitmap's lit cells as a CSS mask that stretches with its box. The brand
 * SVGs keep their own 51x50 cells, and would miss the canvas's square ones.
 */
export function bitmapMask(rows: readonly string[]) {
  const path = rows
    .flatMap((row, y) =>
      [...row.matchAll(/1+/g)].map(
        ({ 0: { length }, index }) => `M${index} ${y}h${length}v1h-${length}z`,
      ),
    )
    .join('')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${rows[0].length} ${rows.length}' preserveAspectRatio='none' shape-rendering='crispEdges'><path d='${path}'/></svg>`
  return `url("data:image/svg+xml,${svg.replace(/[<>#%"]/g, encodeURIComponent)}")`
}
