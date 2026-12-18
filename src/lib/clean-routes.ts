import type { TransitionBeforePreparationEvent } from 'astro:transitions/client'

/**
 * Pages kept at clean addresses that have no page built for them: most
 * plugins, at /plugins/<owner>/<name>/. Each is drawn by a frame page
 * (`shell`) that reads the address. A link to one loads the frame in its
 * place while the address stays the clean one, so neither the frame's own
 * address nor the not-found page ever shows. A visit from outside, or a
 * reload, reaches the not-found page, which sends it to the frame
 * (src/pages/404.astro). Addresses that do have a page, like the built-in
 * plugins', load as any page does.
 */
const ROUTES: Array<{ match: RegExp; shell: string }> = [
  { match: /^\/plugins\/[^/]+\/[^/]+\/?$/, shell: '/plugins/view/' },
]

export function watchCleanRoutes() {
  document.addEventListener('astro:before-preparation', (event) => {
    const preparation = event as TransitionBeforePreparationEvent
    const route = ROUTES.find(({ match }) =>
      match.test(preparation.to.pathname),
    )
    if (!route) return
    const load = preparation.loader
    preparation.loader = async () => {
      const to = preparation.to
      const page = await fetch(to.href, {
        method: 'HEAD',
        signal: preparation.signal,
      }).catch(() => null)
      if (page?.ok) return load()
      preparation.to = new URL(route.shell, to)
      try {
        await load()
      } finally {
        preparation.to = to
      }
    }
  })
}
