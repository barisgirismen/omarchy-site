/**
 * Mark a side list's row as the current one the moment it's clicked. The
 * manual's chapter list and the directories' collection lists only mark
 * the new row once the new page is in, and a navigation first covers the
 * page (Astro's view transition), which takes the hover off the row under
 * the pointer: for a moment the row just left was the only one lit, and
 * then it faded out as the new one faded in, so the highlight seemed to
 * jump back and slide over. The clicked row keeps the current row's look
 * (data-going, styles.css) until the list marks it itself.
 */
export function watchSideListClicks() {
  let going: HTMLAnchorElement | null = null
  let navigating = false
  let fallback = 0
  const clear = () => {
    window.clearTimeout(fallback)
    going?.removeAttribute('data-going')
    going = null
    navigating = false
  }
  // After a frame, so the list has drawn its own mark first.
  const clearSoon = () =>
    requestAnimationFrame(() => requestAnimationFrame(clear))

  document.addEventListener('click', (event) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>(
      '.side-list a[href]',
    )
    if (!link || link.target === '_blank' || link.origin !== location.origin)
      return
    clear()
    going = link
    link.setAttribute('data-going', '')
    // A pick the list makes in place (a collection, a category) is marked
    // straight away; a navigation once its page is in. If neither comes,
    // let the mark go.
    fallback = window.setTimeout(clear, 3000)
    requestAnimationFrame(() => {
      if (!navigating) clearSoon()
    })
  })
  document.addEventListener('astro:before-preparation', () => {
    if (going) navigating = true
  })
  document.addEventListener('astro:page-load', () => {
    if (going) clearSoon()
  })
}
