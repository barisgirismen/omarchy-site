import type { TransitionBeforePreparationEvent } from 'astro:transitions/client'

/**
 * Most plugins and all makers have no page of their own in the build: at some
 * 10,000, each would add 170 KB. One page, the frame, draws them all, at each one's own
 * address. A link on the site loads the frame in the address's place. A visit
 * from outside gets the not-found page, which goes to the frame, and the frame
 * puts the address back.
 */
const FRAMES: Array<{ at: RegExp; frame: string }> = [
  // Omarchy's own plugins have pages.
  {
    at: /^\/plugins\/(?!omarchy\/)[\w-]+\/[\w-]+\/?$/,
    frame: '/plugins/view/',
  },
  { at: /^\/makers\/[\w-]+\/?$/, frame: '/makers/view/' },
]

/** Going back, a page has to be as tall as where the reader left it before
 *  it's drawn. */
const holdHeight = (main: HTMLElement | null, y = 0) => {
  if (main && y > 0) main.style.minHeight = `${y + innerHeight}px`
}
export const releaseHeight = () =>
  document.getElementById('main')?.style.removeProperty('min-height')

export function watchCleanRoutes() {
  document.addEventListener('astro:before-preparation', (event) => {
    const change = event as TransitionBeforePreparationEvent
    const { to, navigationType, loader } = change
    const found = FRAMES.find(({ at }) => at.test(to.pathname))
    if (!found) return
    change.loader = async () => {
      change.to = new URL(found.frame, to)
      try {
        await loader()
      } finally {
        change.to = to
      }
      const page = change.newDocument
      if (!page) return
      // The tab's title changes once, when the page is drawn.
      page.title = document.title
      if (navigationType === 'traverse')
        holdHeight(page.getElementById('main'), history.state?.scrollY)
    }
  })
}

/** In the frame, before anything shows: the address it was asked for. */
export const frameScript = `{
  const at = new URLSearchParams(location.search).get("at")
  if (at) history.replaceState(history.state, "", location.pathname.replace("view/", at + "/") + location.hash)
  ;(${holdHeight})(document.getElementById("main"), history.state?.scrollY)
}`
