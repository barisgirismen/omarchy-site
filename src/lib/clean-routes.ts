import type { TransitionBeforePreparationEvent } from 'astro:transitions/client'

/**
 * Pages kept at clean addresses that have no page built for them: most
 * plugins, at /plugins/<owner>/<name>/, and every maker, at
 * /makers/<login>/. Each is drawn by a frame page
 * (`shell`) that reads the address. A link to one loads the frame in its
 * place while the address stays the clean one, so neither the frame's own
 * address nor the not-found page ever shows. A visit from outside, or a
 * reload, reaches the not-found page, which sends it to the frame
 * (src/pages/404.astro); behind omarchy.baris.sh's Cloudflare worker, the
 * address itself answers with the frame, named for the plugin or maker, so
 * that's loaded directly. Addresses that do have a page, like the built-in
 * plugins', load as any page does.
 */
const ROUTES: Array<{ match: RegExp; shell: string }> = [
  { match: /^\/plugins\/[^/]+\/[^/]+\/?$/, shell: '/plugins/view/' },
  { match: /^\/makers\/[^/]+\/?$/, shell: '/makers/view/' },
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
      const shell = new URL(route.shell, to)
      // Ask whether the address answers with a page: a built plugin's, or,
      // behind the site's Cloudflare worker, the frame already named for
      // the plugin or maker. Fetch the frame meanwhile, so it's in the
      // cache by the time it's needed rather than after.
      fetch(shell.href, { signal: preparation.signal }).catch(() => {})
      const page = await fetch(to.href, {
        method: 'HEAD',
        signal: preparation.signal,
      }).catch(() => null)
      if (page?.ok) return load()
      preparation.to = shell
      try {
        await load()
      } finally {
        preparation.to = to
      }
      // The tab keeps the page's title until the frame has drawn the plugin
      // or maker and names it, so it changes once, not to the frame's
      // title first.
      if (preparation.newDocument)
        preparation.newDocument.title = document.title
    }
  })
}
