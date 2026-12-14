const tocSelector = '[data-manual-toc]'
const viewportSelector = '[data-slot="scroll-area-viewport"]'

/** How long a chapter change's own moves keep the list's scrollbar hidden:
 *  longer than base-ui shows it for after a scroll. */
const SETTLE_MS = 900

/**
 * Keep the reader's place in the manual's chapter list. The list's island
 * is kept across chapter changes (transition:persist), but the swap takes
 * it out of the page and puts it back, which resets where it's scrolled
 * to, and then Astro refocuses the clicked link, which scrolls the list to
 * it. So its offset is carried across the swap, and the incoming chapter is
 * nudged into view in the same step, before the page paints: the list
 * never visibly moves. The current chapter is read from the incoming page,
 * since the kept list only marks it once its island re-renders.
 *
 * Being kept, the list's scroll area sees those moves as scrolling and
 * would show its scrollbar, on every arrival from the prev/next links or
 * search, so for a moment after a chapter change the scrollbar stays hidden
 * unless the pointer is on the list (data-settling, in styles.css).
 */
export function watchManualTocScroll() {
  let scrollTop: number | null = null
  let current = -1
  let settled = 0

  // scrollIntoView would also scroll the window and every other scrollable
  // ancestor; this moves only the list. The link lands a row in from the
  // edge, clear of the scroll fade and with a neighbour showing; at either
  // end of the list the browser clamps the offset, which lifts the fade.
  const reveal = (viewport: Element, link: Element | null | undefined) => {
    if (!link) return
    const view = viewport.getBoundingClientRect()
    const rect = link.getBoundingClientRect()
    const margin = rect.height
    if (rect.top < view.top + margin)
      viewport.scrollTop -= view.top + margin - rect.top
    else if (rect.bottom > view.bottom - margin)
      viewport.scrollTop += rect.bottom - (view.bottom - margin)
  }

  const onBeforeSwap = (event: Event) => {
    scrollTop =
      document.querySelector(`${tocSelector} ${viewportSelector}`)?.scrollTop ??
      null
    const incoming = (event as Event & { newDocument?: Document }).newDocument
    const links = [...(incoming?.querySelectorAll(`${tocSelector} a`) ?? [])]
    current = links.findIndex((a) => a.getAttribute('aria-current') === 'page')
  }
  const onAfterSwap = () => {
    const toc = document.querySelector<HTMLElement>(tocSelector)
    const viewport = toc?.querySelector(viewportSelector)
    if (toc && viewport) {
      toc.setAttribute('data-settling', '')
      window.clearTimeout(settled)
      settled = window.setTimeout(
        () => toc.removeAttribute('data-settling'),
        SETTLE_MS,
      )
      if (scrollTop !== null) viewport.scrollTop = scrollTop
      if (current >= 0)
        reveal(viewport, viewport.querySelectorAll('a')[current])
    }
    scrollTop = null
    current = -1
  }

  const initial = document.querySelector(`${tocSelector} ${viewportSelector}`)
  if (initial) reveal(initial, initial.querySelector('[aria-current="page"]'))
  document.addEventListener('astro:before-swap', onBeforeSwap)
  document.addEventListener('astro:after-swap', onAfterSwap)
  return () => {
    window.clearTimeout(settled)
    document.removeEventListener('astro:before-swap', onBeforeSwap)
    document.removeEventListener('astro:after-swap', onAfterSwap)
  }
}
