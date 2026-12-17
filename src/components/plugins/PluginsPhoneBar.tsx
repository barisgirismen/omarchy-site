import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDownIcon } from '@/components/icons'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  followListing,
  navItems,
  useActiveItem,
} from '@/components/plugins/PluginsNav'
import type { PluginNav } from '@/astro/plugins-data'

/**
 * The plugin pages' collections on a phone, in the manual's phone pattern
 * (#63): a bar that stays under the navbar as a second row of it, with its
 * height, its surface and the window's full width, naming the collection
 * you're in and how many plugins it holds. Tapped, the listings drop down
 * over the page, and close on a pick, a tap outside or Escape. Only the
 * chevron moves as it opens. Rows are 44px tall, for thumbs.
 */
export function PluginsPhoneBar({
  nav,
  active,
}: {
  nav: PluginNav
  active: { key: string; current: boolean } | null
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const marked = useActiveItem(active)
  const items = navItems(nav)
  const current = items.find((item) => item.key === marked?.key) ?? null

  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      root.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div
      ref={root}
      data-plugins-bar
      data-open={open ? '' : undefined}
      // One below the navbar, so it goes under the navbar rather than over it.
      className="sticky top-(--nav-h) z-[calc(var(--z-nav)-1)] -mx-4 mb-8 sm:-mx-6 lg:hidden"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((was) => !was)}
        // The navbar's own surface: the page's colour at 90% over a blur.
        // Only a line under it: the navbar already draws the one above.
        className="flex h-14 w-full items-center gap-3 border-b border-border-subtle bg-[color-mix(in_srgb,var(--color-bg)_90%,transparent)] px-4 text-start backdrop-blur-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6"
      >
        <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-text">
          {current?.label ?? t('Plugins')}
        </span>
        {current?.count !== undefined ? (
          <span className="shrink-0 font-mono text-[11px] text-text-muted tabular-nums">
            {number(current.count)}
          </span>
        ) : null}
        <ChevronDownIcon
          className={`mr-px size-4 shrink-0 text-text-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <nav
        id={id}
        aria-label={t('Plugins')}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-border-subtle bg-bg shadow-xl"
      >
        <ul className="scroll-accent max-h-[min(70dvh,32rem)] overflow-y-auto overscroll-contain py-2">
          {items.map((item) => {
            const on = marked?.key === item.key
            return (
              <li
                key={item.key}
                className={
                  item.divided
                    ? 'mt-2 border-t border-border-subtle pt-2'
                    : undefined
                }
              >
                <a
                  href={item.href}
                  aria-current={on && marked?.current ? 'page' : undefined}
                  onClick={(event) => {
                    setOpen(false)
                    followListing(event)
                  }}
                  className={`flex min-h-11 items-center gap-4 px-4 py-2.5 font-mono text-[13px] leading-snug sm:px-6 ${
                    on ? 'text-brand' : 'text-text-secondary active:text-text'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.count !== undefined ? (
                    <span
                      className={`shrink-0 text-[11px] tabular-nums ${on ? '' : 'text-text-muted'}`}
                    >
                      {number(item.count)}
                    </span>
                  ) : null}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
