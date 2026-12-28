const tocSelector = '[data-manual-toc]'
const viewportSelector = '[data-slot="scroll-area-viewport"]'

// Base UI shows its scrollbar for a short time after any scroll, even
// when we moved the list ourselves to keep a link in view.
const settling = new WeakMap<Element, number>()

export function revealManualLink(link: Element | null | undefined) {
  const viewport = link?.closest(viewportSelector)
  const column = viewport?.closest(`${tocSelector}, [data-manual-sections]`)
  if (!link || !viewport || !column) return
  column.setAttribute('data-settling', '')
  window.clearTimeout(settling.get(column))
  settling.set(
    column,
    window.setTimeout(() => column.removeAttribute('data-settling'), 900),
  )

  // Leave a row clear of the faded edge, without scrolling the page.
  const view = viewport.getBoundingClientRect()
  const rect = link.getBoundingClientRect()
  if (rect.top < view.top + rect.height)
    viewport.scrollTop -= view.top + rect.height - rect.top
  else if (rect.bottom > view.bottom - rect.height)
    viewport.scrollTop += rect.bottom - (view.bottom - rect.height)
}

// A persisted island can lose its scroll offset when Astro moves it. Read
// the incoming selection before React updates the retained chapter links.
export function watchManualTocScroll() {
  let scrollTop: number | null = null
  let current = -1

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
      if (scrollTop !== null) viewport.scrollTop = scrollTop
      if (current >= 0)
        revealManualLink(viewport.querySelectorAll('a')[current])
    }
    scrollTop = null
    current = -1
  }

  document.addEventListener('astro:before-swap', onBeforeSwap)
  document.addEventListener('astro:after-swap', onAfterSwap)
}
