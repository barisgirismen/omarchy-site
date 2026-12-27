/**
 * Pages drawn in the browser (a maker's, most plugins': lib/clean-routes.ts)
 * are short until they've loaded, so going back to one, or reloading it, put
 * the reader where that short page ended, not where they were. So each is
 * given the height it last had until it's drawn (releaseHeight).
 */
const KEY = 'omarchy-heights'
const DRAWN = /^\/(makers\/[^/]+|plugins\/[^/]+\/[^/]+)\/?$/

const read = (): Record<string, number> => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<
      string,
      number
    >
  } catch {
    return {}
  }
}

export function watchHeights() {
  const keep = (path: string) => {
    const main = document.getElementById('main')
    // Left before it was drawn: the height it was given stands.
    if (!DRAWN.test(path) || !main || main.style.minHeight) return
    const { [path]: _, ...rest } = read()
    // The last few dozen pages, the newest last.
    const kept = [...Object.entries(rest).slice(-40), [path, main.offsetHeight]]
    try {
      sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)))
    } catch {
      // Storage full or off: the page is only placed as it was before.
    }
  }
  document.addEventListener('astro:before-swap', (event) => {
    const { from, to, newDocument, navigationType } = event as unknown as {
      from: URL
      to: URL
      newDocument: Document
      navigationType: string
    }
    keep(from.pathname)
    const height = read()[to.pathname]
    const main = newDocument.getElementById('main')
    if (navigationType === 'traverse' && height && main)
      main.style.minHeight = `${height}px`
  })
  addEventListener('pagehide', () => keep(location.pathname))
}

/** For the first page of a visit, before its place is given back to it
 *  (Base.astro). */
export const keptHeightScript = `try{var h=JSON.parse(sessionStorage.getItem('${KEY}')||'{}')[location.pathname],s=history.state;if(h&&s&&s.scrollY>0&&/^\\/(makers|plugins)\\//.test(location.pathname))document.getElementById('main').style.minHeight=h+'px'}catch(e){}`

/** The page is drawn: its own height counts again. */
export function releaseHeight() {
  document.getElementById('main')?.style.removeProperty('min-height')
}
