import { Popover } from '@base-ui/react/popover'
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import { GlobeIcon } from '@/components/icons/GlobeIcon'
import { ChevronUpIcon, SearchIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { number } from '@/i18n/format'
import { flag, language, locale, sortedLocales, t } from '@/i18n/site'
import { languageMenuCopy, localeHref } from '@/lib/menu'
import {
  flattenSections,
  moveActive,
  scriptName,
  switcherSections,
} from '@/lib/language-switcher'

/**
 * The header and footer share a popup that lists every edition by its own name,
 * with a field on top that finds one among a hundred by that name, its
 * English name or its code. The field is a combobox over the list, so the
 * arrows move a cursor down the rows while typing continues, and Enter goes
 * where the cursor is; the rows are still real links for Tab and the pointer.
 */
/** The names in Geist cut down to their letters, so opening the menu does
 *  not fetch whole font files for a few words (scripts/lang-name-fonts.mjs). */
const nameFont = { fontFamily: "'Geist Names', var(--font-sans), system-ui" }

export function LanguageSwitcher({
  path,
  footer = false,
}: {
  path: string
  footer?: boolean
}) {
  // A native popover keeps the links usable if the footer never hydrates.
  const [fallback, setFallback] = useState(footer)
  useEffect(() => setFallback(false), [])
  const FooterTrigger = fallback ? 'button' : Popover.Trigger
  const [open, setOpen] = useState(false)
  const [suffix, setSuffix] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  // The popup hangs from the bar rather than from the globe: its top is the
  // bar's bottom edge (a grid line on desktop), its end edge the globe's.
  const anchor = useMemo(
    () => ({
      get contextElement() {
        return trigger.current ?? undefined
      },
      getBoundingClientRect() {
        const globe = trigger.current!.getBoundingClientRect()
        const bar =
          trigger.current!.closest('header')?.getBoundingClientRect() ?? globe
        return DOMRect.fromRect({
          x: globe.x,
          y: bar.y,
          width: globe.width,
          height: bar.height,
        })
      },
    }),
    [],
  )
  const id = useId()
  const listId = `${id}-list`
  const optionId = (code: string) => `${id}-${code}`

  const sections = useMemo(() => switcherSections(query), [query])
  const rows = useMemo(() => flattenSections(sections), [sections])
  const indexOf = useMemo(
    () => new Map(rows.map(([code], at) => [code, at])),
    [rows],
  )
  const activeCode = rows[active]?.[0]

  useEffect(() => setActive(0), [query])

  // Keep the cursor's row in view as the arrows move it past the edge.
  useEffect(() => {
    if (!open || !activeCode) return
    document
      .getElementById(`${id}-${activeCode}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [open, activeCode, id])

  const hrefFor = (code: string) => localeHref(code, path, suffix)

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    // Home and End belong to the caret once there is text to move it through.
    if ((event.key === 'Home' || event.key === 'End') && query) return
    const moved = moveActive(active, rows.length, event.key)
    if (moved !== null) {
      event.preventDefault()
      setActive(moved)
      return
    }
    if (event.key === 'Enter') {
      if (!activeCode) return
      event.preventDefault()
      window.location.assign(hrefFor(activeCode))
      return
    }
    // Esc drops the query first and the popup second, so a mistyped filter
    // costs one key rather than reopening the switcher.
    if (event.key === 'Escape' && query) {
      event.preventDefault()
      event.stopPropagation()
      setQuery('')
    }
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setSuffix(window.location.search + window.location.hash)
          setQuery('')
          setActive(0)
        }
        setOpen(next)
      }}
    >
      {footer ? (
        <FooterTrigger
          type="button"
          popoverTarget={fallback ? id : undefined}
          data-footer-language={language}
          aria-label={`${t('Language')}: ${locale.name}`}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-[13px] whitespace-nowrap text-text-secondary hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <GlobeIcon className="size-4" />
          <bdi lang={language}>{locale.name}</bdi>
          <ChevronUpIcon className="size-3.5" />
        </FooterTrigger>
      ) : (
        <Tooltip>
          <TooltipTrigger
            render={
              <Popover.Trigger
                ref={trigger}
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${t('Language')}: ${locale.name}`}
                    data-nav-glyph
                    className="relative h-8 w-8 text-text-secondary transition-[background-color,transform] hover:text-text before:absolute before:-inset-1 lg:h-[calc(var(--pxr)*3)] lg:w-[calc(var(--pxr)*3)]"
                  />
                }
              />
            }
          >
            <GlobeIcon className="size-5" />
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={10}>
            {t('Change website language')}
          </TooltipContent>
        </Tooltip>
      )}
      {fallback && (
        <nav
          id={id}
          popover="auto"
          aria-label={t('Language')}
          className="m-auto max-h-[70dvh] overflow-y-auto border border-border-subtle bg-bg p-2 text-text [&_a]:block [&_a]:px-4 [&_a]:py-3"
        >
          {sortedLocales.map(([code, entry]) => (
            <a
              key={code}
              href={hrefFor(code)}
              hrefLang={code}
              lang={code}
              dir="auto"
            >
              {entry.name}
            </a>
          ))}
        </nav>
      )}
      <Popover.Portal>
        <Popover.Positioner
          anchor={footer ? undefined : anchor}
          side={footer ? 'top' : 'bottom'}
          sideOffset={footer ? 8 : 0}
          align={footer ? 'start' : 'end'}
          collisionPadding={16}
          // Pinned to the window, as the bar it hangs from is. Placed in the
          // page, it scrolled with the page for a frame or more before being
          // put back under the bar, so an open menu stuttered on a scroll.
          positionMethod="fixed"
          // Placed in the header's own direction, which is always ltr, so on
          // right-to-left editions the popup still ends at the globe's
          // right edge; its content reads in the edition's direction.
          dir={footer ? (locale.direction ?? 'ltr') : 'ltr'}
          className={footer ? 'z-(--z-dropdown)' : 'z-[100]'}
        >
          {/* The list scrolls inside the same ScrollArea the manual's chapter
              list uses, so the bar is the site's thin one rather than the
              browser's. The popup is a column of a set height, which the
              area needs to know how far it may scroll. The positioner's
              available height has a fallback so the height never resolves
              to nothing before the variable is set. The popup reads in the
              sans stack, so a name in a script the brand faces do not carry
              falls to a proportional system face rather than the generic
              monospace one. Its measures are in --lc: on desktop the hero's
              grid cell, so the popup's edges and rows sit on the grid lines
              the bar is built on; below that, 11px. It's 24 cells wide
              everywhere: room for the longest name, Português (Portugal),
              and the longest search label, Rechercher des langues. */}
          <Popover.Popup
            ref={popup}
            // On a touch screen the field waits for a tap: focusing it would
            // raise the keyboard over the list the menu was opened to scroll,
            // so the popup takes focus instead.
            initialFocus={() =>
              matchMedia('(pointer: fine)').matches
                ? input.current
                : popup.current
            }
            dir={locale.direction ?? 'ltr'}
            style={{ fontFamily: 'var(--font-sans), system-ui' }}
            // Focus only rests on the popup itself on touch screens, where
            // the field waits for a tap: the field's own ring is the menu's.
            className="relative flex h-[round(down,min(70svh,var(--available-height,70svh)),calc(var(--lc)*4))] w-[calc(var(--lc)*24)] flex-col border outline-none border-border-subtle bg-bg text-text shadow-xl [--lc:11px] lg:[--lc:var(--pxc-fit,10px)]"
          >
            {/* Points up at the globe across the cell between them, like
                the tooltips' arrow: a square turned 45°, its centre on the
                popup's top border, wearing that border on its two upper
                sides and the popup's ground below, so it reads as one shape. */}
            {!footer && (
              <Popover.Arrow className="-top-[6px] size-2.5 rotate-45 border-t border-l border-border-subtle bg-bg" />
            )}
            <Popover.Title className="sr-only">{t('Language')}</Popover.Title>
            <div className="flex h-[calc(var(--lc)*4)] shrink-0 items-center gap-(--lc) border-b border-border-subtle px-(--lc)">
              <span className="flex size-[calc(var(--lc)*2)] shrink-0 items-center justify-center">
                <SearchIcon className="size-[calc(var(--lc)*1.6)] text-text-muted" />
              </span>
              <input
                ref={input}
                type="search"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={
                  activeCode ? optionId(activeCode) : undefined
                }
                aria-autocomplete="list"
                aria-label={languageMenuCopy.search}
                dir="auto"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder={languageMenuCopy.search}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none pointer-coarse:text-base placeholder:text-text-muted [&::-webkit-search-cancel-button]:hidden"
              />
            </div>

            <div className="sr-only" aria-live="polite">
              {query.trim()
                ? rows.length === 0
                  ? languageMenuCopy.none
                  : (rows.length === 1
                      ? t('{n} result')
                      : t('{n} results')
                    ).replace('{n}', number(rows.length))
                : ''}
            </div>

            {/* When the list scrolls, the rows stop where its bar starts, so
                the bar sits right beside them and never passes over a row.
                The bar shows for as long as the popup is open, and the
                popup's height is whole rows of four cells: under the search
                row and the two headings (4 + 3 + 4 + 3 cells), that leaves
                the last row in view cut in half, so the list plainly goes on. */}
            <ScrollArea className="[&>[data-slot=scroll-area-scrollbar]]:opacity-100">
              <nav aria-label={t('Language')}>
                {rows.length === 0 ? (
                  <p className="ps-[calc(var(--lc)*4)] pe-(--lc) py-[calc(var(--lc)*2)] text-sm text-text-muted">
                    {languageMenuCopy.none}
                  </p>
                ) : (
                  <ul
                    id={listId}
                    role="listbox"
                    aria-label={t('Language')}
                    className="[[data-has-overflow-y]_&]:me-1.5"
                  >
                    {sections.map((section) => {
                      const heading =
                        section.kind === 'current'
                          ? languageMenuCopy.current
                          : section.kind === 'script'
                            ? scriptName(section.script!)
                            : null
                      return (
                        <Fragment key={section.script ?? section.kind}>
                          {heading ? (
                            <li
                              role="presentation"
                              className="flex h-[calc(var(--lc)*3)] items-end ps-[calc(var(--lc)*4)] pe-(--lc) pb-1 text-[11px] text-text-muted"
                            >
                              {heading}
                            </li>
                          ) : null}
                          {section.rows.map(([code, entry]) => {
                            const at = indexOf.get(code)!
                            return (
                              <li
                                key={code}
                                id={optionId(code)}
                                role="option"
                                aria-selected={at === active}
                                onPointerMove={() => setActive(at)}
                                className={
                                  at === active
                                    ? 'bg-[color-mix(in_srgb,var(--color-text)_8%,transparent)] text-brand'
                                    : undefined
                                }
                              >
                                <a
                                  href={hrefFor(code)}
                                  hrefLang={code}
                                  lang={code}
                                  aria-current={
                                    code === language ? 'true' : undefined
                                  }
                                  className="flex h-[calc(var(--lc)*4)] items-center gap-(--lc) px-(--lc) text-sm focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring aria-current:bg-surface-2"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="flex size-[calc(var(--lc)*2)] shrink-0 items-center justify-center overflow-hidden text-[calc(var(--lc)*1.7)] leading-none"
                                  >
                                    {flag(entry.domain, entry.flag)}
                                  </span>
                                  <span
                                    dir="auto"
                                    style={nameFont}
                                    className="min-w-0 flex-1 truncate"
                                  >
                                    {entry.name}
                                  </span>
                                </a>
                              </li>
                            )
                          })}
                        </Fragment>
                      )
                    })}
                  </ul>
                )}
              </nav>
            </ScrollArea>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
