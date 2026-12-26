import { useEffect, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { useLocation } from '@tanstack/react-router'
import {
  sideLinkActiveClass,
  sideLinkClass,
  sideListClass,
} from '@/components/ManualLayout'
import { ScrollArea } from '@/components/ui/scroll-area'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { BUILT_IN, MARKETPLACE_REPO, readQuery } from '@/lib/plugin-catalogue'
import type { PluginNav } from '@/astro/plugins-data'
import { cn } from '@/lib/utils'
import { dividedClass } from '@/components/DirectoryToolbar'
import { FiltersColumn } from '@/components/FiltersColumn'

/** The marketplace's categories, as the site names them. */
const CATEGORY_LABELS: Record<string, string> = {
  Widgets: t('Widgets'),
  Productivity: t('Productivity'),
  System: t('System'),
  Hardware: t('Hardware'),
  Desktop: t('Desktop'),
  Appearance: t('Appearance'),
  'Developer Tools': t('Developer tools'),
  Kids: t('Kids'),
  Other: t('Other'),
}

export const categoryLabel = (category: string) =>
  CATEGORY_LABELS[category] ?? category

export const SUBMIT_URL = `${MARKETPLACE_REPO}/issues/new?template=submit-plugin.yml`
export const VERIFY_URL = `${MARKETPLACE_REPO}/issues/new?template=verify-plugin.yml`

export type NavItem = {
  /** 'all', 'category:<slug>', 'built-in' or 'publish'. */
  key: string
  label: string
  href: string
  count?: number
  /** Set apart from the items above it by a rule. */
  divided?: boolean
  /** A collection's category, as the address carries it (null for all). */
  category?: string | null
}

export const listingHref = (category: string | null) =>
  category ? `/plugins/?category=${encodeURIComponent(category)}` : '/plugins/'

/** The key of the listing a directory address shows. */
export const listingKey = (category: string | null) =>
  !category ? 'all' : category === BUILT_IN ? BUILT_IN : `category:${category}`

/** The left column's items, in order: every community plugin, each
 *  category, then the plugins built into Omarchy, then how to publish. */
export function navItems(nav: PluginNav): Array<NavItem> {
  return [
    {
      key: 'all',
      label: t('All plugins'),
      href: listingHref(null),
      count: nav.community,
      category: null,
    },
    ...nav.categories.map((c) => ({
      key: `category:${c.slug}`,
      label: categoryLabel(c.category),
      href: listingHref(c.slug),
      count: c.count,
      category: c.slug,
    })),
    {
      key: BUILT_IN,
      label: t('Built into Omarchy'),
      href: listingHref(BUILT_IN),
      count: nav.builtin,
      divided: true,
      category: BUILT_IN,
    },
    {
      key: 'publish',
      label: t('Publish a plugin'),
      href: '/plugins/publish/',
      divided: true,
    },
  ]
}

type Active = { key: string; current: boolean } | null

/** A plugin page rendered in the browser names its collection with this
 *  event once its plugin has loaded, for the columns built before it. */
export const COLLECTION_EVENT = 'omarchy:plugin-collection'

/** Kept on the document, not in this module: each island can load its own
 *  copy of it. */
const here = () => location.pathname + location.search

export function announceCollection(key: string) {
  document.documentElement.dataset.pluginCollection = `${here()} ${key}`
  window.dispatchEvent(new Event(COLLECTION_EVENT))
}

/** Which item a page marks. The directory's own comes from its address,
 *  read on the server as the bare /plugins/ and in the browser in full;
 *  a plugin rendered in the browser announces its own. */
export function useActiveItem(active: Active): Active {
  const { pathname, search } = useLocation()
  const [loaded, setLoaded] = useState<string | null>(null)
  useEffect(() => {
    const read = () => {
      const [path, key] = (
        document.documentElement.dataset.pluginCollection ?? ''
      ).split(' ')
      setLoaded(path === here() ? key : null)
    }
    read()
    window.addEventListener(COLLECTION_EVENT, read)
    return () => window.removeEventListener(COLLECTION_EVENT, read)
  }, [pathname, search])
  if (pathname.replace(/\/+$/, '') === '/plugins')
    return { key: listingKey(readQuery(search).category), current: true }
  return active ?? (loaded ? { key: loaded, current: false } : null)
}

export const LOCATION_EVENT = 'omarchy:location'

/**
 * On the directory itself, a listing is the same page with another
 * address: the address is swapped in place, and the directory, listening,
 * shows it without a page load. Everywhere else the link is followed.
 */
/** A click that follows a link in place, not in a new tab or window. */
export const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey

export function followListing(event: MouseEvent<HTMLAnchorElement>) {
  const to = new URL(event.currentTarget.href, location.href)
  if (
    !isPlainClick(event) ||
    to.origin !== location.origin ||
    to.pathname !== '/plugins/' ||
    location.pathname.replace(/\/+$/, '') !== '/plugins'
  )
    return
  event.preventDefault()
  history.replaceState(history.state, '', `${to.pathname}${to.search}`)
  window.dispatchEvent(new Event(LOCATION_EVENT))
}

/**
 * The plugin pages' left column on desktop: the manual's chapter list,
 * with its place, width, divider and rows, holding the collections with
 * their counts, then Publish, and on the directory its Refine filters
 * below them. The collection you're in is marked as the manual
 * marks its chapter; a plugin's page marks its category the same way,
 * without calling it the current page.
 *
 * On a plugin's page and Publish it's kept across pages (transition:persist
 * in PluginsFrame.astro), so its scroll position and scrollbar stay put.
 */
/** Fired when the plugins column's slot for a page's details is ready. */
export const SIDE_EXTRA_EVENT = 'omarchy-side-extra'

export function PluginsNav({
  nav,
  active,
  onCategory,
  children,
}: {
  nav: PluginNav
  active: Active
  /** On the directory, picking a collection keeps the other filters: it's
   *  handed here instead of followed. */
  onCategory?: (category: string | null) => void
  /** The directory's Refine groups, under the collections and Publish. */
  children?: ReactNode
}) {
  const followed = useActiveItem(active)
  const markReady = (slot: HTMLDivElement | null) => {
    if (!slot || slot.hasAttribute('data-ready')) return
    slot.setAttribute('data-ready', '')
    window.dispatchEvent(new Event(SIDE_EXTRA_EVENT))
  }
  // The directory marks its collection from its own query.
  const marked = onCategory ? active : followed
  const items = navItems(nav)
  const row = (item: NavItem) => {
    const on = marked?.key === item.key
    return (
      <li
        key={item.key}
        className={
          item.divided ? 'mt-3 border-t border-border-subtle pt-3' : undefined
        }
      >
        <a
          href={item.href}
          onClick={(event) => {
            if (
              onCategory &&
              item.category !== undefined &&
              isPlainClick(event)
            ) {
              event.preventDefault()
              onCategory(item.category)
              return
            }
            followListing(event)
          }}
          aria-current={on && marked?.current ? 'page' : undefined}
          // The manual's chapter link, with room for a count. The marked
          // one's colours replace the link's own (cn), not sit beside them.
          className={cn(
            sideLinkClass,
            'flex items-baseline gap-3',
            on && sideLinkActiveClass,
          )}
        >
          <span className="min-w-0 truncate">{item.label}</span>
          {item.count !== undefined ? (
            <span className="ml-auto shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
              {number(item.count)}
            </span>
          ) : null}
        </a>
      </li>
    )
  }
  return (
    <>
      <nav
        aria-label={t('Plugins')}
        data-manual-toc
        className={sideListClass}
        // lib/manual-toc-scroll.ts marks the column data-settling as a page
        // arrives, which can be before this island hydrates.
        suppressHydrationWarning
      >
        {/* As tall as the column, up to the window; past that it scrolls. */}
        <ScrollArea
          className="h-auto max-h-[calc(100dvh-var(--nav-h)-5rem-var(--player-foot,0px))] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-5rem-var(--player-foot,0px))]"
          scrollFade
        >
          <div className="flex flex-col pr-[calc(var(--nav-split-inset,2rem)-0.5rem)]">
            <ul>{items.map(row)}</ul>
            {children ? (
              <div className={cn(dividedClass, 'pb-3 sides:hidden')}>
                {children}
              </div>
            ) : null}
            {/* A plugin's page puts its right column's details here, for
                windows too narrow for that column (PluginDetail), once this
                column has hydrated (data-ready), so they don't trip it. */}
            <div ref={markReady} data-side-extra className="sides:hidden" />
          </div>
        </ScrollArea>
      </nav>
      {children ? <FiltersColumn>{children}</FiltersColumn> : null}
    </>
  )
}
