/**
 * Marks the view each directory was last left in, or the one its address
 * asks for, on <html> as `data-plugins-view` and `data-themes-view`, before
 * the page paints: run from the head (Base.astro), and again after every
 * page swap. A directory's page as the server built it shows that view
 * from there (DirectoryToolbar's pendingView), where it used to show the
 * default and then switch. Self-contained, as it's also inlined as a
 * script of its own.
 */
export function markDirectoryViews() {
  const root = document.documentElement
  for (const directory of ['plugins', 'themes']) {
    let view: string | null = null
    try {
      if (location.pathname.startsWith(`/${directory}/`))
        view = new URLSearchParams(location.search).get('view')
      if (view !== 'list' && view !== 'grid')
        view = localStorage.getItem(`omarchy-directory-view:${directory}`)
    } catch {
      view = null
    }
    if (view === 'list' || view === 'grid')
      root.setAttribute(`data-${directory}-view`, view)
    else root.removeAttribute(`data-${directory}-view`)
  }
}

export const directoryViewScript = `(${markDirectoryViews.toString()})()`
