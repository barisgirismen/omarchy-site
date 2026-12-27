/**
 * A link clicked with a mouse or a finger lets go of focus. Left focused,
 * it drew its focus ring at the first key pressed afterwards, even a key
 * that only scrolls the page (the arrows, Space, Page Down), and after
 * going back, as the browser took the reader for a keyboard user from
 * then on. A link reached with the keyboard keeps its focus: Enter on it
 * fires a click with no pointer behind it (detail 0), which is left alone.
 */
export function releaseClickedLinks() {
  document.addEventListener('click', (event) => {
    if (event.detail === 0) return
    const link = (event.target as Element | null)?.closest?.('a[href]')
    if (link instanceof HTMLElement && link === document.activeElement)
      link.blur()
  })
}
