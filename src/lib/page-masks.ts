/**
 * Brand shapes that mask a gradient, written into the page instead of
 * fetched. As files (brand/omarchy-wordmark.svg and the rest) they loaded
 * like images, so on a reload the text around a logo could paint first and
 * the logo blink in after it.
 *
 * Each shape is a CSS variable named after it, --<name>. Most browsers get
 * the SVG as a data URL. Firefox loads even a data URL mask in the
 * background and hides the element until it is ready, so there the
 * variable points at an SVG <mask> in the page instead, which paints with
 * the page. Firefox is the only browser that can mask HTML with one.
 */
export type PageMask = { name: string; svg: string }

/** A pixel bitmap as an SVG of 51 by 50 cells, the brand files' own units,
 *  so every edge rounds to the same pixel it does in those files. */
export function bitmapSvg(rows: readonly string[], width: number) {
  const path = rows
    .flatMap((row, y) =>
      [...row.matchAll(/1+/g)].map((run) => {
        const w = run[0].length * 51
        return `M${run.index! * 51} ${y * 50}h${w}v50h-${w}z`
      }),
    )
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width * 51} ${rows.length * 50}" shape-rendering="crispEdges"><path d="${path}"/></svg>`
}

/** The shape as a CSS mask image. */
const dataUrl = (svg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}")`

/** The shape as an SVG <mask> stretched over the masked box, in white so
 *  every shape inside it shows fully. */
function maskElement({ name, svg }: PageMask) {
  const [, attrs, body] = svg.trim().match(/^<svg([^>]*)>([\s\S]*)<\/svg>$/)!
  const [x, y, w, h] = attrs
    .match(/viewBox="([^"]+)"/)![1]
    .split(/[\s,]+/)
    .map(Number)
  const crisp = attrs.includes('crispEdges')
    ? ' shape-rendering="crispEdges"'
    : ''
  const shapes = body.replace(/ fill="[^"]*"/g, '')
  return `<mask id="${name}-mask" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1"><g fill="#fff"${crisp} transform="scale(${1 / w} ${1 / h}) translate(${-x} ${-y})">${shapes}</g></mask>`
}

/** The <mask> elements, for an <svg> in the page. It must not be inside
 *  anything display:none, or Firefox has no mask to draw with. */
export const maskElements = (masks: PageMask[]) =>
  masks.map(maskElement).join('')

/** An <svg> holding the masks, for the body. */
export const maskDefs = (masks: PageMask[]) =>
  `<svg aria-hidden="true" width="0" height="0" style="position:absolute">${maskElements(masks)}</svg>`

/** The CSS setting each --<name>, for a <style> element. */
export const maskCss = (masks: PageMask[]) =>
  `:root{${masks.map((m) => `--${m.name}:${dataUrl(m.svg)}`).join(';')}}@supports (-moz-appearance:none){:root{${masks.map((m) => `--${m.name}:url(#${m.name}-mask)`).join(';')}}}`
