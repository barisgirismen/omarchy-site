import type { TransitionBeforeSwapEvent } from 'astro:transitions/client'

/**
 * Change the tab's title once per navigation. Astro's router swaps the new
 * page in, title and all, then sets the old title back for a moment while
 * it writes the history entry, so the entry for the page left keeps its
 * own title, then sets the new one again: the tab read new, old, new. The
 * incoming page now keeps the old title through the swap, and the new one
 * is set once the router is done with the history.
 */
export function keepTitleSteady() {
  document.addEventListener('astro:before-swap', (event) => {
    const incoming = (event as TransitionBeforeSwapEvent).newDocument
    const title = incoming.title
    incoming.title = document.title
    document.addEventListener(
      'astro:after-swap',
      () => {
        document.title = title
      },
      { once: true },
    )
  })
}
