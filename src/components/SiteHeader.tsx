import { t } from '@/i18n/site'
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement, RefObject } from 'react'
import {
  DownloadIcon,
  GithubIcon,
  MENU_BARS_FOLD_MS,
  MenuBarsIcon,
  PaletteIcon,
  RssIcon,
  SearchIcon,
  XIcon,
} from '@/components/icons'
import { OmarchyMarkDrawn, OmarchyWordmark } from '@/components/Brand'
import { GlobeIcon } from '@/components/icons/GlobeIcon'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { MusicMenuControl } from '@/components/MusicControl'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useHashLink, useTopLink } from '@/lib/hash-scroll'
import { OPEN_PICKER_EVENT, THEME_EVENT, groundOf } from '@/lib/theme'
import { OPEN_SEARCH_EVENT } from '@/lib/search'
import { cn } from '@/lib/utils'
import { fitNavToGrid, navFitScript } from '@/lib/pixel-grid'

function NavTooltip({
  children,
  label,
  shortcut,
}: {
  children: ReactElement
  label: string
  shortcut?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="bottom" sideOffset={10}>
        {label}
        {shortcut && (
          <kbd className="ml-1 rounded border border-current/25 px-1 font-mono text-[11px] opacity-75">
            {shortcut}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

// Each goes to a page of the site (`to`) or, given an `href`, elsewhere.
const navLinks: Array<{ label: string } & ({ to: string } | { href: string })> =
  [
    { to: '/news/', label: t('News') },
    { to: '/manual/', label: t('Manual') },
    { to: '/plugins/', label: t('Plugins') },
    { to: '/themes/', label: t('Themes') },
  ]

/** Choose the visible label layer before paint to prevent a navigation flash. */
const useBeforePaint =
  typeof document === 'undefined' ? useEffect : useLayoutEffect

/** Write surface opacity to CSS while scrolling; measure section geometry once per layout. */
function useNavSurface(
  sheetOpen: boolean,
  /** React's view of whether the hero is under the bar. The swap itself is
   *  decided on every scroll in paint(); this only holds the real labels
   *  while the menu toggle finishes closing over the hero. */
  blended: boolean,
  bar: RefObject<HTMLElement | null>,
  /** Re-surveyed on arrival at a new page, whose sections are its own. */
  pathname: string,
) {
  const wasOpen = useRef(sheetOpen)
  // Before paint: React flips data-nav-blend on the
  // bar in its commit, and this effect moves the ghost to match. Run after
  // paint, the two land a frame apart, and that frame shows the real labels
  // hidden with the ghost not yet up (nothing in the bar), or both at once
  // (the ghost's difference blend cancels the labels to near black) - a
  // blink every time the hero edge crosses the bar.
  useBeforePaint(() => {
    const el = bar.current
    if (!el) return
    const justClosed = wasOpen.current && !sheetOpen
    wasOpen.current = sheetOpen
    // Keep real labels visible until the menu toggle finishes its closing animation.
    let holding = blended && justClosed

    const solid = (on: boolean) => {
      // Render the label state as an attribute so it also applies before hydration.
      if (!on && holding) return
      if (on) el.removeAttribute('data-nav-blend')
      else el.setAttribute('data-nav-blend', '')
      const ghost = document.querySelector<HTMLElement>('[data-nav-ghost]')
      if (ghost) ghost.style.opacity = on ? '0' : '1'
    }

    type Ground = {
      top: number
      bottom: number
      colour: string
      hero: boolean
    }
    let grounds: Ground[] = []
    let height = 0
    /** The hero bottom in page coordinates. */
    let heroBottom = 0
    /** The <main> the last survey read. The route changes before the DOM
     *  does, so the one mounted when this effect runs may be the outgoing
     *  page's; comparing identities is how the swap is noticed. */
    let surveyed: Element | null = null
    let heroUp = false
    // Read hover state immediately on navigation; only mouse pointers have persistent hover.
    let hovering =
      window.matchMedia('(hover: hover)').matches && el.matches(':hover')

    const survey = () => {
      // Keep the size watcher pointed at whichever <main> is actually
      // mounted; the one this effect started with may already be gone.
      const main = document.querySelector('main')
      if (main !== surveyed) {
        surveyed = main
        sizes.disconnect()
        if (main) sizes.observe(main)
      }
      const hero = document.querySelector('[data-hero-sentinel]')
      heroUp = hero !== null
      heroBottom = hero
        ? hero.getBoundingClientRect().bottom + window.scrollY
        : 0
      height = el.getBoundingClientRect().height
      const sections = document.querySelectorAll<HTMLElement>(
        'main > section, main [data-ground]',
      )
      const nodes = sections.length
        ? [...sections]
        : [...document.querySelectorAll<HTMLElement>('main')]

      const footer = document.querySelector<HTMLElement>('footer')
      if (footer) nodes.push(footer)

      // The hero is a ground like any other, with its own colour (the
      // field's), so the bar wears it over the hero too.
      grounds = nodes.map((node) => {
        // A section's border must remain visible as it passes under the bar.
        const box = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return {
          top: box.top + window.scrollY + parseFloat(style.borderTopWidth),
          bottom:
            box.bottom + window.scrollY - parseFloat(style.borderBottomWidth),
          colour: groundOf(node) ?? 'var(--color-bg)',
          hero: node.hasAttribute('data-hero-sentinel'),
        }
      })
      return grounds.length > 0
    }

    /**
     * The bar carries a section's colour only while it is wholly inside that
     * section: from the moment its own top edge meets the section's top, to
     * the moment its bottom edge meets the section's bottom. Outside that -
     * which is exactly while a boundary is crossing it - it carries nothing.
     *
     * Both switches happen at the instant the fill and the thing behind it are
     * the same colour, so neither is visible. What you see instead is a bar
     * that hides the page sliding under it, and lets a section edge pass
     * through in the open.
     *
     * Cheap enough to run straight from the scroll event: it reads scrollY,
     * which costs no layout, and compares it against numbers taken once.
     */
    /** The innermost ground at a point down the page, or none. */
    const groundAt = (y: number) => {
      let found: Ground | null = null
      for (const g of grounds) if (y >= g.top && y < g.bottom) found = g
      return found
    }

    // On a phone the bar is never bare past the hero. Going bare lets
    // whatever is scrolling under the bar show straight through it for the
    // moment a section edge is crossing, which behind the wordmark read as
    // a leak. The edge still passes through pixel by pixel: while it is
    // inside the bar, the bar paints the upper section's colour down to the
    // edge and the lower section's below it, both at the usual 90% over the
    // blur, and the split moves with the scroll.
    const phone = window.matchMedia('(max-width: 767.98px)')
    const wash = (colour: string) =>
      `color-mix(in srgb, ${colour} 90%, transparent)`

    const paint = () => {
      const y = window.scrollY
      const top = groundAt(y)
      const bottom = groundAt(y + height)
      const whole = top && top === bottom ? top : null
      const crossing = top !== bottom && !sheetOpen
      // On a desktop the bar is bare over the hero and while the hero's edge
      // crosses it: the hero paints the bar's colour and blur itself, on a
      // strip that sticks to the top of the window inside it (HeroNavGhost),
      // so the hero's own border is where the strip ends, in step with the
      // scroll. At any other edge the bar goes bare while the edge crosses:
      // one plain colour shows above it and another below.
      const here = phone.matches
        ? (top ?? bottom)
        : whole && !whole.hero
          ? whole
          : null
      let image = ''
      let fill = '1'
      if (phone.matches && crossing) {
        // Where the edge is, down the bar. Only the two colours meet there:
        // the sections' own border lines stay out of a phone's bar.
        const edge =
          top && bottom
            ? Math.min(top.bottom, bottom.top > y ? bottom.top : Infinity)
            : top
              ? top.bottom
              : bottom!.top
        const split = Math.round(edge - y)
        const above = top ? wash(top.colour) : 'transparent'
        const below = bottom ? wash(bottom.colour) : 'transparent'
        image = `linear-gradient(to bottom, ${above} ${split}px, ${below} ${split}px)`
        fill = '0'
      }
      el.style.backgroundImage = image
      el.style.setProperty('--nav-fill', fill)
      if (here) el.style.setProperty('--nav-ground', here.colour)
      else if (!heroUp) el.style.setProperty('--nav-ground', 'var(--color-bg)')
      el.style.setProperty('--nav-surface', here || !heroUp ? '1' : '0')
      el.toggleAttribute(
        'data-nav-past-hero',
        !heroUp || (phone.matches ? y + height : y) >= heroBottom,
      )
      // The ghost holds the labels for as long as the hero is under the bar,
      // and hovering hands them over early: it sits under the bar and cannot
      // answer a pointer. "Under the bar" is the observer's question in
      // useHeroInView - is the hero's bottom edge below the bar's - answered
      // here from the scroll that moved it. The observer's answer reaches the
      // bar through React a few frames later (Firefox, on a fast wheel, over
      // 100ms), and until it did the bar stayed blended over the next section,
      // where the ghost's colours, matched to the hero's field, all but vanish:
      // the links and icons went blank, then came back.
      const overHero = heroUp && heroBottom - y > height
      solid(sheetOpen || !overHero || hovering)
    }

    const hold = holding
      ? window.setTimeout(() => {
          holding = false
          paint()
        }, MENU_BARS_FOLD_MS)
      : 0

    const onEnter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      hovering = true
      paint()
    }
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      hovering = false
      paint()
    }

    const relayout = () => {
      survey()
      paint()
    }

    // Arriving at /#install, the page is moved to the anchor by whatever
    // handles the hash, which may be before this attaches - and a scroll that
    // has already happened sends no event to catch up on. One more pass once
    // the current task is done reads wherever the page actually ended up.
    const settle = window.setTimeout(relayout, 0)

    // Sections grow as images and fonts land, which moves every edge below.
    // survey() points this at the mounted <main>, and re-points it when the
    // page under the bar is swapped for another.
    const sizes = new ResizeObserver(relayout)

    // The page mounts async on a client-side navigation, so wait for it.
    let probe = 0
    const wait = () => {
      if (survey()) {
        paint()
        return
      }
      probe = requestAnimationFrame(wait)
    }
    wait()

    // Observe DOM swaps because route updates can precede the incoming page mounting.
    const arrivals = new MutationObserver(() => {
      if (document.querySelector('main') !== surveyed) relayout()
    })
    arrivals.observe(document.documentElement, {
      childList: true,
      subtree: true,
    })

    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointerleave', onLeave)
    phone.addEventListener('change', paint)
    window.addEventListener('scroll', paint, { passive: true })
    window.addEventListener('resize', relayout)
    // Each ground's colour is read once and held, so a theme has to say when
    // it has changed or the bar keeps the last one until the next scroll.
    window.addEventListener(THEME_EVENT, relayout)
    return () => {
      cancelAnimationFrame(probe)
      window.clearTimeout(settle)
      window.clearTimeout(hold)
      arrivals.disconnect()
      sizes.disconnect()
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointerleave', onLeave)
      phone.removeEventListener('change', paint)
      el.style.backgroundImage = ''
      el.style.removeProperty('--nav-fill')
      window.removeEventListener('scroll', paint)
      window.removeEventListener('resize', relayout)
      window.removeEventListener(THEME_EVENT, relayout)
    }
  }, [sheetOpen, blended, bar, pathname])
}

export function SiteHeader({
  path = '/',
  hero: initialHero = false,
}: {
  path?: string
  /** The page opens on a hero, so the bar starts out blended over it. Every
   *  other page starts with the bar in its past-the-hero state: the frosted
   *  surface, and on a phone the wordmark in place of the mark. Left to the
   *  first scroll check, those painted as the hero state and then changed. */
  hero?: boolean
}) {
  // The scroll handler owns the surface and wordmark after the first render.
  const [hero] = useState(initialHero)
  const { pathname } = useLocation({ serverPath: path })
  // The section you're in, by address: a news post is in News, any chapter
  // in Manual. Its label is in the brand color. The text links have no fill,
  // on hover or here: placed by their letters, their boxes can't have the
  // same space either side and still sit on the grid's lines, and a fill
  // would show that.
  // A clicked link is marked at once, not when the next page arrives: in
  // between, the browser drops the link's hover, and it showed its resting
  // color for a moment on the way to the brand color.
  const [going, setGoing] = useState<string | null>(null)
  useEffect(() => setGoing(null), [pathname])
  const here = pathname.endsWith('/') ? pathname : `${pathname}/`
  const inSection = (to: string) => (going ? going === to : here.startsWith(to))
  const [menuOpen, setMenuOpen] = useState(false)
  const installLink = useHashLink('install')
  const homeLink = useTopLink()
  // The bar wears its surface over the hero too, so the labels are always
  // the real ones: the blended copy over the hero only reads through a
  // bare bar.
  const transparent = false

  useEffect(() => setMenuOpen(false), [pathname])
  // Keep the desktop bar on the pixel grid as the window, zoom or fonts
  // change (navFitScript placed it before first paint).
  useEffect(() => {
    const fonts = document.fonts
    fitNavToGrid()
    window.addEventListener('resize', fitNavToGrid)
    fonts?.addEventListener('loadingdone', fitNavToGrid)
    // The header is kept across pages, and whether it splits depends on the
    // page (data-side-columns), so it's fitted again as each page swaps in,
    // before that page paints.
    document.addEventListener('astro:after-swap', fitNavToGrid)
    return () => {
      window.removeEventListener('resize', fitNavToGrid)
      fonts?.removeEventListener('loadingdone', fitNavToGrid)
      document.removeEventListener('astro:after-swap', fitNavToGrid)
    }
  }, [])
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])
  useEffect(() => {
    const root = document.documentElement
    if (menuOpen) root.dataset.navMenu = 'open'
    else delete root.dataset.navMenu
    return () => {
      delete root.dataset.navMenu
    }
  }, [menuOpen])
  const bar = useRef<HTMLDivElement>(null)
  // Continue tracking section colors after the hero leaves the viewport.
  useNavSurface(menuOpen, transparent, bar, pathname)

  const glyph = (
    <Link
      to="/"
      aria-label={t('Omarchy home')}
      // Home, or the top of it when already there - what a mark in this
      // corner is expected to do. Search has its own place in the bar.
      onClick={homeLink}
      className="mark-draw-trigger nav-mark relative flex items-center"
    >
      {/* On a phone, leaving the hero, the square mark gives way to the
          wordmark in one crossfade: the mark shrinks a little and blurs as
          it goes, the wordmark grows out of the same corner and sharpens as
          it comes, and the blur bridges the two, so it reads as the logo
          turning rather than one picture cut for another. Back over the
          hero it plays the other way, and a scroll that turns back midway
          turns it around from wherever it is. Plain fades with less
          motion. */}
      <OmarchyMarkDrawn className="size-[22px] shrink-0 origin-left transition-[opacity,scale,filter] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity max-md:group-data-[nav-past-hero]/bar:scale-90 max-md:group-data-[nav-past-hero]/bar:opacity-0 max-md:group-data-[nav-past-hero]/bar:blur-[2px] motion-reduce:max-md:group-data-[nav-past-hero]/bar:scale-100 motion-reduce:max-md:group-data-[nav-past-hero]/bar:blur-none lg:size-[calc(var(--pxc)*2)]" />
      <OmarchyWordmark className="absolute top-1/2 left-0 w-28 origin-left -translate-y-1/2 scale-95 text-brand opacity-0 blur-[2px] transition-[opacity,scale,filter] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] group-data-[nav-past-hero]/bar:scale-100 group-data-[nav-past-hero]/bar:opacity-100 group-data-[nav-past-hero]/bar:blur-none motion-reduce:scale-100 motion-reduce:blur-none motion-reduce:transition-opacity md:hidden" />
    </Link>
  )

  // The logo is the way home, so search has its own button at the start of
  // the icon row. It opens the same menu as Cmd/Ctrl+K and the slash key.
  const search = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t('Search Omarchy')}
      data-nav-glyph
      className="relative h-8 w-8 text-text-secondary transition-[background-color,transform] hover:text-text before:absolute before:-inset-1 lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT))}
    >
      <SearchIcon className="size-5" />
    </Button>
  )

  const theme = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t('Change website theme')}
      data-nav-glyph
      className="relative h-8 w-8 text-text-secondary transition-[background-color,transform] hover:text-text before:absolute before:-inset-1 lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_PICKER_EVENT))}
    >
      <PaletteIcon className="size-5" />
    </Button>
  )

  // Padded like the text links beside it, and at least as wide as the pair
  // of rail arrows below it (two size-10 buttons and their gap-2). On
  // desktop, fitNavToGrid rounds it up to whole cells of the hero's grid.
  const install = (
    <Button
      data-nav-install
      className="relative h-8 min-w-22 px-3 before:absolute before:-inset-y-1.5 lg:h-[calc(var(--pxr)*3)]"
      nativeButton={false}
      onClick={installLink}
      render={<Link to="/" hash="install" />}
    >
      {t('Install')}
    </Button>
  )

  return (
    <header dir="ltr" className="pixel-container sticky top-0 z-(--z-nav)">
      <div
        // On a hero page reloaded partway down, the inline script after the
        // page (navScrollInitScript) has already moved this bar past the
        // hero by the time it hydrates. React keeps what it finds; this only
        // keeps it from reporting the difference.
        suppressHydrationWarning
        ref={bar}
        data-nav-blend={transparent ? '' : undefined}
        data-nav-past-hero={hero ? undefined : ''}
        // With the sheet down, the bar is the top of the sheet and wears its
        // ground rather than the section's: taking a colour from the page
        // behind it would put a seam across the one surface being looked at.
        className={cn('group/bar', menuOpen && 'bg-bg/95 backdrop-blur-lg')}
        style={{
          // On the bar rather than the header, so both the surface it paints
          // and the height the hooks measure include the strip above it.
          paddingTop: 'env(safe-area-inset-top)',
          backgroundColor: menuOpen
            ? undefined
            : `color-mix(in srgb, var(--nav-ground, var(--color-bg)) calc(var(--nav-surface, ${hero ? 0 : 1}) * var(--nav-fill, 1) * 90%), transparent)`,
          backdropFilter: menuOpen
            ? undefined
            : `blur(calc(var(--nav-surface, ${hero ? 0 : 1}) * 12px))`,
        }}
      >
        <div className="nav-row mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          {glyph}

          <nav
            data-nav-links
            data-nav-cells
            aria-label={t('Main')}
            className="hidden items-center md:flex"
          >
            {navLinks.map((link) =>
              'href' in link ? (
                <a
                  key={link.label}
                  href={link.href}
                  className="px-2 py-1.5 text-sm whitespace-nowrap lg:px-3 text-[var(--t-nav-idle,var(--t-text-secondary))] hover:text-[var(--nav-hover,var(--t-text))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.label}
                  to={link.to}
                  aria-current={inSection(link.to) ? 'page' : undefined}
                  onClick={(event) => {
                    if (
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey
                    )
                      setGoing(link.to)
                  }}
                  className={
                    'px-2 py-1.5 text-sm whitespace-nowrap lg:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ' +
                    (inSection(link.to)
                      ? 'text-[var(--t-nav-active,var(--t-brand))]'
                      : 'text-[var(--t-nav-idle,var(--t-text-secondary))] hover:text-[var(--nav-hover,var(--t-text))]')
                  }
                >
                  {link.label}
                </Link>
              ),
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <div className="nav-icons hidden items-center gap-1 md:flex">
              <TooltipProvider delay={300}>
                <NavTooltip label={t('Search Omarchy')} shortcut="⌘K / Ctrl+K">
                  {search}
                </NavTooltip>
                <NavTooltip label={t('Change website theme')} shortcut="T">
                  {theme}
                </NavTooltip>
                <LanguageSwitcher path={pathname} />
                <NavTooltip label={t('Subscribe via RSS')}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Omarchy RSS feed')}
                    data-nav-glyph
                    className="relative h-8 w-8 text-text-secondary transition-[background-color,transform] hover:text-text before:absolute before:-inset-1 lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]"
                    nativeButton={false}
                    render={<a href="/news/rss.xml" />}
                  >
                    <RssIcon className="size-5" />
                  </Button>
                </NavTooltip>
                <NavTooltip label={t('View Omarchy on GitHub')}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Omarchy on GitHub')}
                    data-nav-glyph
                    className="relative h-8 w-8 text-text-secondary transition-[background-color,transform] hover:text-text before:absolute before:-inset-1 lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]"
                    nativeButton={false}
                    render={<a href="https://github.com/omacom/omarchy" />}
                  >
                    <GithubIcon className="size-5" />
                  </Button>
                </NavTooltip>
                <NavTooltip label={t('Follow Omarchy on X')}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Omarchy on X')}
                    data-nav-glyph
                    className="relative h-8 w-8 text-text-secondary transition-[background-color,transform] hover:text-text before:absolute before:-inset-1 lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]"
                    nativeButton={false}
                    render={<a href="https://x.com/omarchy" />}
                  >
                    <XIcon className="size-5" />
                  </Button>
                </NavTooltip>
              </TooltipProvider>
              <span className="nav-install ml-2 flex">{install}</span>
            </div>
            {/* One row and one gap for the three, measured by what is drawn.
                The menu's bars reach a pixel nearer the edge of their box
                than the palette and globe do, so the menu takes a pixel more
                room. Its box hangs 7px past the content edge so the bars end
                on that edge, the way the wordmark starts on the other - so it
                wears no chip, which would hang past the edge with it; the
                bars turning into a cross already say the menu is open. */}
            <div className="flex items-center gap-1 md:hidden">
              {theme}
              <LanguageSwitcher path={pathname} />
              <Button
                variant="ghost"
                size="icon"
                data-nav-toggle
                className="relative -mr-[7px] ml-px size-8 text-text-secondary transition-transform hover:bg-transparent hover:text-text before:absolute before:-inset-1 aria-expanded:bg-transparent"
                aria-expanded={menuOpen}
                aria-controls="site-menu"
                aria-label={menuOpen ? t('Close menu') : t('Menu')}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <MenuBarsIcon open={menuOpen} className="size-[22px]" />
              </Button>
            </div>
          </div>
        </div>
      </div>
      {/* Tapping the page behind the sheet closes it. The header is an
          inline-size container, so it is the containing block for fixed
          children as well - bottom-0 would resolve to the bar's own 56px, and
          the scrim is sized explicitly instead. Dimmed and blurred the way
          the search and the theme picker dim the page, so the three open
          alike; a wash of the page's own colour barely showed on a dark
          theme. */}
      {menuOpen ? (
        <div
          data-menu-scrim
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="absolute inset-x-0 top-(--nav-h) h-svh bg-black/55 supports-backdrop-filter:backdrop-blur-xs md:hidden"
        />
      ) : null}

      {/* Overlaid, not stacked: pushing the page down would change the bar's
          height and with it the hero's offsets. */}

      <div
        id="site-menu"
        hidden={!menuOpen}
        className="absolute inset-x-0 top-(--nav-h) border-b border-border-subtle bg-bg/95 backdrop-blur-lg md:hidden"
      >
        <nav
          aria-label={t('Main pages')}
          className="mx-auto flex max-w-6xl flex-col px-4 py-2"
        >
          {navLinks.map((link) =>
            'href' in link ? (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="py-3 text-[15px] text-[var(--t-nav-idle,var(--t-text-secondary))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                aria-current={inSection(link.to) ? 'page' : undefined}
                // Marked as on the bar, by the brand color; not a bolder
                // weight, which would reflow the label.
                className={
                  'py-3 text-[15px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ' +
                  (inSection(link.to)
                    ? 'text-[var(--t-nav-active,var(--t-brand))]'
                    : 'text-[var(--t-nav-idle,var(--t-text-secondary))]')
                }
              >
                {link.label}
              </Link>
            ),
          )}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT))
            }}
            className="mt-2 flex items-center gap-2.5 border-t border-border-subtle py-3 pt-4 text-left text-[15px] text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <SearchIcon className="size-5" />
            {t('Search Omarchy')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              window.dispatchEvent(new CustomEvent(OPEN_PICKER_EVENT))
            }}
            className="flex items-center gap-2.5 py-3 text-left text-[15px] text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <PaletteIcon className="size-5" />
            {t('Change the theme')}
          </button>
          <MusicMenuControl open={menuOpen} path={pathname} />
          {/* Install on a row of its own, the one to act on; under it RSS,
              GitHub and X, labeled, a third of the row each. */}
          <div className="mt-2 flex flex-col gap-2.5 border-t border-border-subtle pt-4 pb-2">
            <Button
              className="w-full"
              nativeButton={false}
              onClick={(event) => {
                setMenuOpen(false)
                installLink(event)
              }}
              render={<Link to="/" hash="install" />}
            >
              <DownloadIcon className="size-5" />
              {t('Install')}
            </Button>
            <div className="grid grid-cols-3 gap-2.5">
              <Button
                variant="outline"
                nativeButton={false}
                render={<a href="/news/rss.xml" />}
              >
                <RssIcon className="size-5" />
                RSS
              </Button>
              <Button
                variant="outline"
                nativeButton={false}
                render={<a href="https://github.com/omacom/omarchy" />}
              >
                <GithubIcon className="size-5" />
                GitHub
              </Button>
              <Button
                variant="outline"
                aria-label={t('Omarchy on X')}
                nativeButton={false}
                render={<a href="https://x.com/omarchy" />}
              >
                <XIcon className="size-5" />X
              </Button>
            </div>
          </div>
        </nav>
      </div>
      {/* Lays the desktop bar on the hero's pixel grid before first paint. */}
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: navFitScript }}
      />
    </header>
  )
}

/** Render inside the hero stacking context so labels can blend with its canvas. */
export function HeroNavGhost() {
  // Whether the theme is light or dark decides how the copy blends
  // (styles.css). A theme only says so in its color-scheme, which a
  // selector can't read, so it's copied onto the node as each theme lands.
  const ghost = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const read = () =>
      ghost.current?.setAttribute(
        'data-scheme',
        getComputedStyle(document.documentElement).colorScheme.includes('light')
          ? 'light'
          : 'dark',
      )
    read()
    window.addEventListener(THEME_EVENT, read)
    return () => window.removeEventListener(THEME_EVENT, read)
  }, [])

  // Use the header's shared hero state to keep both label layers synchronized.
  return (
    <>
      {/* The bar's colour and blur over the hero, on a desktop. A strip the
          bar's height sticks to the top of the window inside the hero, and
          the bar above it is bare. Being sticky, the strip can't leave the
          hero, so as the hero's edge rises through the bar the browser
          pushes the strip up with it, ending at the hero's border in the
          same frame, where a strip moved from a scroll handler would trail
          a frame behind and cover the line. The hero has to clip rather
          than hide its overflow, or it would be the strip's scroller. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] hidden md:block"
      >
        <div data-nav-under className="sticky top-0 h-(--nav-h)" />
      </div>
      <div
        ref={ghost}
        aria-hidden="true"
        dir="ltr"
        data-nav-ghost
        className="pointer-events-none fixed inset-x-0 top-0 z-(--z-nav) mix-blend-difference"
        // The header hydrates before the hero does, and its effect writes this
        // node's opacity in between - 1 with the hero up, 0 with the page
        // reloaded further down, or the pointer already resting on the bar, or
        // on a phone. React then hydrates this node against whichever value it
        // found. Declaring the property keeps React from reporting an inline
        // style it never rendered; suppressing the warning covers the loads
        // where the effect's answer was 0. React does not patch attributes on
        // a mismatch, so the effect's value, the right one, is what stays.
        style={{ paddingTop: 'env(safe-area-inset-top)', opacity: 0 }}
        suppressHydrationWarning
      >
        <div className="nav-row mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <span className="nav-mark flex items-center">
            <span className="block size-[22px] shrink-0 lg:size-[calc(var(--pxc)*2)]" />
          </span>

          <span data-nav-cells className="hidden items-center md:flex">
            {navLinks.map((link) => (
              <span
                key={link.label}
                className="px-2 py-1.5 text-sm whitespace-nowrap lg:px-3"
                style={{ color: 'var(--t-hdr-text-2)' }}
              >
                {link.label}
              </span>
            ))}
          </span>

          <span className="ml-auto flex items-center gap-2.5">
            <span
              className="nav-icons hidden items-center gap-1 md:flex"
              style={{ color: 'var(--t-hdr-text-2)' }}
            >
              <span className="flex h-8 w-8 items-center justify-center lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]">
                <SearchIcon className="size-5" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]">
                <PaletteIcon className="size-5" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]">
                <GlobeIcon className="size-5" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]">
                <RssIcon className="size-5" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]">
                <GithubIcon className="size-5" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]">
                <XIcon className="size-5" />
              </span>
              {/* Install holds its own colours, so the ghost only holds its
                place - same box, same type metrics, nothing painted. The
                border is part of the box: the real button wears a 1px
                transparent one, and without it here the ghost's icons sat
                2px to the right of the real ones, so every swap between
                the two layers read as a wiggle. */}
              <span
                aria-hidden="true"
                data-nav-install
                className="nav-install ml-2 inline-flex h-8 min-w-22 items-center justify-center border border-transparent px-3 text-sm font-medium lg:h-[calc(var(--pxr)*3)]"
                style={{ color: 'transparent' }}
              >
                {t('Install')}
              </span>
            </span>
          </span>
        </div>
      </div>
    </>
  )
}
