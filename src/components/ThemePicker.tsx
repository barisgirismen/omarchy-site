import { Dialog } from '@base-ui/react/dialog'
import { number } from '@/i18n/format'
import { searchable, t } from '@/i18n/site'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import {
  OPEN_PICKER_EVENT,
  PICKER_STATE_EVENT,
  SITE_THEMES,
  switchTheme,
  paintFavicon,
  watchChrome,
  readTheme,
} from '@/lib/theme'
import { useIsNarrow } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'

const previewSrc = (id: string) => `/assets/images/theme-previews/${id}.webp`

/** Omarchy's card slant: a 2.5% lean, top edge shifted right of the bottom. */
const PARALLELOGRAM = 'polygon(2.5% 0%, 100% 0%, 97.5% 100%, 0% 100%)'

/** Inset in the same coordinate box to keep the slanted border edges parallel. */
const parallelogramInset = (b: string) =>
  `polygon(calc(2.5% + ${b}) ${b}, calc(100% - ${b}) ${b}, calc(97.5% - ${b}) calc(100% - ${b}), ${b} calc(100% - ${b}))`

/** True while the keystroke belongs to a field the reader is typing into. */
const isTyping = (target: EventTarget | null) => {
  const el = target as HTMLElement | null
  if (!el?.tagName) return false
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  )
}

type SiteTheme = (typeof SITE_THEMES)[number]

/**
 * The themes a filter finds, as Omarchy's own picker finds them: the filter
 * anywhere in the name or the id, ignoring case, and here accents too, so
 * "rose" finds Rosé Pine. In the deck's order, which is the list's.
 */
const themesMatching = (filter: string) => {
  const needle = searchable(filter)
  if (!needle) return SITE_THEMES
  return SITE_THEMES.filter(
    (theme) =>
      searchable(theme.name).includes(needle) || theme.id.includes(needle),
  )
}

/** The filter without its last word, for Ctrl+Backspace. */
const dropWord = (filter: string) => filter.replace(/\S*\s*$/, '')

export function ThemePicker() {
  const portrait = useIsNarrow()
  const [open, setOpen] = useState(false)
  /** Base UI's handle on the dialog, to take it down at once for the wipe. */
  const actions = useRef<Dialog.Root.Actions>(null)
  const [selected, setSelected] = useState(SITE_THEMES[0].id)
  /** Typed while the picker is open, as in Omarchy: no field, just keys. */
  const [filter, setFilter] = useState('')
  const themes = useMemo(() => themesMatching(filter), [filter])
  const at = themes.findIndex((theme) => theme.id === selected)
  const dialogRef = useRef<HTMLDivElement>(null)
  /** The theme's name under the deck, which takes it; focused on opening. */
  const nameButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  /** Whether the trigger was wearing a focus ring when it opened the picker. */
  const restoreRing = useRef(false)
  const selectedRef = useRef(selected)
  const filterRef = useRef(filter)

  const select = useCallback((id: string) => {
    selectedRef.current = id
    setSelected(id)
  }, [])

  // The theme in front stays while the filter still finds it; otherwise the
  // first theme it finds comes forward, the way Omarchy's picker does it.
  const refilter = useCallback(
    (next: string) => {
      filterRef.current = next
      setFilter(next)
      const found = themesMatching(next)
      if (found.length && !found.some((t) => t.id === selectedRef.current))
        select(found[0].id)
    },
    [select],
  )

  const openPicker = useCallback(() => {
    const current = readTheme()
    refilter('')
    select(
      SITE_THEMES.some((t) => t.id === current) ? current : SITE_THEMES[0].id,
    )
    const trigger = document.activeElement as HTMLElement | null
    // Reopened while still fading out, focus is yet to leave the picker, and
    // the trigger it goes back to is still the one that opened it first.
    if (!dialogRef.current?.contains(trigger)) {
      restoreFocus.current = trigger
      restoreRing.current = trigger?.matches(':focus-visible') ?? false
    }
    setOpen(true)
  }, [])

  /** Close, fading out; choose takes it down at once for the theme wipe. */
  const close = useCallback(() => setOpen(false), [])

  /** Where a finger went down, and how far it has travelled since. */
  const swipe = useRef({ id: -1, from: 0, moved: 0 })

  /** Steps through the themes the filter finds, wrapping at either end. */
  const step = useCallback(
    (delta: number) => {
      const found = themesMatching(filterRef.current)
      if (!found.length) return
      const from = Math.max(
        0,
        found.findIndex((t) => t.id === selectedRef.current),
      )
      select(found[(from + delta + found.length) % found.length].id)
    },
    [select],
  )

  const choose = useCallback(() => {
    const next = themesMatching(filterRef.current).find(
      (t) => t.id === selectedRef.current,
    )
    // Nothing found, nothing to take: Enter just closes, as in Omarchy.
    if (!next || next.id === readTheme()) {
      close()
      return
    }
    // The picker has a name in the wipe (see theme-transition.css), so it
    // has to be gone before the browser takes its second snapshot: a named
    // element that disappears mid-transition makes the browser drop the
    // whole wipe. Hence the flushes, rather than letting React close it on
    // its own schedule a frame later and fade it out: closed first, so the
    // dialog knows it is closing, and only then unmounted without the fade.
    switchTheme(
      next.id,
      () => {
        flushSync(close)
        flushSync(() => actions.current?.unmount())
      },
      { frosted: true },
    )
  }, [close])

  // The entry point is T. Omarchy's own chord still works for anyone not on
  // Omarchy, but on Omarchy itself Hyprland binds it at the compositor and
  // consumes it before the browser sees a thing, so the one audience most
  // likely to try it is the one audience it can never reach.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const chord =
        event.code === 'Space' &&
        event.metaKey &&
        event.ctrlKey &&
        event.shiftKey
      // A bare T only: leave Cmd/Ctrl/Alt combinations to the browser, and
      // never fire while someone is typing, or searching the plugin
      // directory for a theme would open the picker on the first letter.
      const plainT =
        event.key.toLowerCase() === 't' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTyping(event.target)
      if (!chord && !plainT) return
      // Open, a T is a letter of the filter (see the picker's own keys).
      if (open && !chord) return
      event.preventDefault()
      if (open) close()
      else openPicker()
    }
    window.addEventListener('keydown', onKey)
    const onOpenRequest = () => openPicker()
    window.addEventListener(OPEN_PICKER_EVENT, onOpenRequest)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_PICKER_EVENT, onOpenRequest)
    }
  }, [open, openPicker, close])

  // The stored theme is stamped before first paint by a script in <head>,
  // which never goes through applyTheme, so the tab icon needs painting
  // once on arrival as well as on every later change.
  useEffect(() => {
    paintFavicon()
    return watchChrome()
  }, [])

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(PICKER_STATE_EVENT, { detail: { open } }),
    )
  }, [open])

  // Decode only the visible previews and their neighbors before opening the picker.
  const warmed = useRef(new Set<string>())
  const warmAround = useCallback((list: readonly SiteTheme[], at: number) => {
    if (!list.length) return
    for (let d = -2; d <= 2; d++) {
      const theme = list[(at + d + list.length * 3) % list.length]
      if (warmed.current.has(theme.id)) continue
      warmed.current.add(theme.id)
      const img = new Image()
      img.fetchPriority = 'low'
      img.decoding = 'async'
      img.src = previewSrc(theme.id)
      // Not every browser has decode(), whatever lib.dom promises.
      img.decode?.().catch(() => {})
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    // Some WebViews lack requestIdleCallback; retain a timeout fallback.
    const idle =
      (window as { requestIdleCallback?: (cb: () => void) => void })
        .requestIdleCallback ??
      ((cb: () => void) => window.setTimeout(cb, 1500))
    idle(() => {
      if (cancelled) return
      const current = SITE_THEMES.findIndex((t) => t.id === readTheme())
      warmAround(SITE_THEMES, current >= 0 ? current : 0)
    })
    return () => {
      cancelled = true
    }
  }, [warmAround])
  useEffect(() => {
    if (open) warmAround(themes, Math.max(0, at))
  }, [open, themes, at, warmAround])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return
      const typed = filterRef.current
      // IE/embedded WebViews deliver the legacy names, so accept both.
      if (event.key === 'ArrowLeft' || event.key === 'Left') {
        event.preventDefault()
        step(-1)
      } else if (event.key === 'ArrowRight' || event.key === 'Right') {
        event.preventDefault()
        step(1)
      } else if (event.key === 'Enter') {
        // The arrows either side of the deck are buttons of their own.
        if ((event.target as Element).closest?.('[data-step]')) return
        event.preventDefault()
        choose()
      } else if (event.key === 'Backspace') {
        if (!typed) return
        event.preventDefault()
        refilter(
          event.ctrlKey || event.altKey || event.metaKey
            ? dropWord(typed)
            : typed.slice(0, -1),
        )
      } else if (event.ctrlKey && event.key.toLowerCase() === 'u') {
        if (!typed) return
        event.preventDefault()
        refilter('')
      } else if (
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        (typed || event.key !== ' ')
      ) {
        // Any printable key filters the deck, as in Omarchy's picker.
        event.preventDefault()
        refilter(typed + event.key)
      }
    }
    // Caught on the way down: the dialog stops the arrow keys bubbling out
    // of it, so they would never reach the window otherwise.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, step, choose, refilter])

  const front = at >= 0 ? themes[at] : undefined

  return (
    <Dialog.Root
      open={open}
      actionsRef={actions}
      onOpenChange={(next, details) => {
        if (next) return
        // A first Escape clears the filter; the next one closes.
        if (details.reason === 'escape-key' && filterRef.current) {
          details.cancel()
          refilter('')
          return
        }
        close()
      }}
    >
      <Dialog.Portal>
        {/* The dimmer and the deck open and close as one, as search does:
            the same curve, 200 ms in and 150 ms out, and still for reduced
            motion. Closing, neither takes a click meant for the page. */}
        <Dialog.Backdrop className="fixed inset-0 z-(--z-modal) isolate bg-black/55 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] supports-backdrop-filter:backdrop-blur-xs data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup
          ref={dialogRef}
          aria-label={t('Theme picker')}
          initialFocus={nameButton}
          // Back to the trigger, wearing a focus ring only if it was before.
          finalFocus={() => {
            restoreFocus.current?.focus({
              focusVisible: restoreRing.current,
              preventScroll: true,
            })
            return false
          }}
          // Swipe walks the deck. Touch only: a mouse drag across the dimmer is
          // how someone closes this, and stepping the cards instead would be a
          // surprise. A swipe that has travelled is not a tap, so the click it
          // ends with is swallowed rather than allowed to take a theme and close.
          onPointerDown={(event) => {
            if (event.pointerType !== 'touch') return
            swipe.current = {
              id: event.pointerId,
              from: event.clientX,
              moved: 0,
            }
          }}
          onPointerMove={(event) => {
            const drag = swipe.current
            if (event.pointerId !== drag.id) return
            drag.moved = event.clientX - drag.from
          }}
          onPointerUp={(event) => {
            const drag = swipe.current
            if (event.pointerId !== drag.id) return
            swipe.current = { ...drag, id: -1 }
            if (Math.abs(drag.moved) > 44) step(drag.moved < 0 ? 1 : -1)
          }}
          onClickCapture={(event) => {
            if (Math.abs(swipe.current.moved) <= 44) return
            swipe.current.moved = 0
            event.preventDefault()
            event.stopPropagation()
          }}
          // Disable native panning so it cannot cancel the deck's pointer gesture.
          className="fixed inset-0 z-(--z-modal) flex touch-none flex-col items-center justify-center outline-none transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:pointer-events-none data-closed:**:pointer-events-none data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none"
          // Its own layer in the theme wipe (see theme-transition.css): kept out
          // of the page's snapshot so the page can be frosted as it is on
          // screen while the cards stay sharp, and both open along the slit.
          style={{ viewTransitionName: 'theme-picker' }}
        >
          {/* A click on the dimmer closes the picker. The dimmer itself is
          drawn above, outside the dialog; this is only its click target. */}
          <div
            aria-hidden="true"
            onClick={() => close()}
            className="absolute inset-0"
          />

          <div
            className={cn(
              'pointer-events-none relative flex w-full items-center justify-center',
            )}
          >
            {themes.map((theme, i) => {
              // Signed distance from the front card, wrapped so the fan is
              // symmetric around the front of the deck.
              const raw = i - at
              const half = themes.length / 2
              const offset =
                raw > half
                  ? raw - themes.length
                  : raw < -half
                    ? raw + themes.length
                    : raw
              const depth = Math.abs(offset)
              if (depth > 2) return null
              // Neighbours tuck in close behind the front card and stay solid,
              // just darkened, the way the OS stacks its deck. The first term
              // compensates for the front card being scale 1 against the sides'
              // 0.88, so every card's visible sliver comes out the same width;
              // a flat step per depth did not, the outer gaps ran wider.
              const shift =
                offset === 0 ? 0 : Math.sign(offset) * (6 + depth * 12)
              return (
                <div
                  key={theme.id}
                  aria-hidden={offset !== 0}
                  className="absolute w-[min(68vw,46rem)] sm:w-[min(72vw,46rem)]"
                  style={{
                    transform: `translateX(${shift}%) scale(${depth === 0 ? 1 : 0.88})`,
                    zIndex: 10 - depth,
                  }}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden={offset !== 0}
                    aria-label={(offset === 0
                      ? t('Use {theme}')
                      : t('Show {theme}')
                    ).replace('{theme}', theme.name)}
                    onClick={() => (offset === 0 ? choose() : step(offset))}
                    className="pointer-events-auto block w-full cursor-pointer [--card-dim:0.55] hover:[--card-dim:0.78]"
                  >
                    <div
                      className={
                        'shadow-2xl ' +
                        (depth === 0 ? 'bg-brand' : 'bg-zinc-500')
                      }
                      style={{ clipPath: PARALLELOGRAM }}
                    >
                      <div
                        className="bg-black"
                        style={{
                          clipPath: parallelogramInset(
                            depth === 0 ? '3px' : '1px',
                          ),
                        }}
                      >
                        <img
                          src={previewSrc(theme.id)}
                          alt={t('{theme} theme preview').replace(
                            '{theme}',
                            theme.name,
                          )}
                          width={1800}
                          height={1012}
                          draggable={false}
                          // Retry an image failure once with a cache-buster.
                          onError={(event) => {
                            const img = event.currentTarget
                            if (img.dataset.retried) return
                            img.dataset.retried = ''
                            window.setTimeout(() => {
                              img.src = `${previewSrc(theme.id)}?retry`
                            }, 1000)
                          }}
                          className="w-full select-none object-cover"
                          style={{
                            aspectRatio: portrait ? '4 / 5' : '1800 / 1012',
                            filter:
                              depth === 0
                                ? undefined
                                : 'brightness(var(--card-dim))',
                          }}
                        />
                      </div>
                    </div>
                  </button>
                </div>
              )
            })}
            {/* Spacer that gives the absolute stack its height */}
            <div
              className="invisible w-[min(68vw,46rem)] sm:w-[min(72vw,46rem)]"
              style={{ aspectRatio: portrait ? '4 / 5' : '1800 / 1012' }}
            />
          </div>

          {front ? (
            <button
              ref={nameButton}
              type="button"
              aria-label={t('Use {theme}').replace('{theme}', front.name)}
              onClick={choose}
              // Its ring, there whenever the keys open the picker, is drawn
              // inside it so it stays clear of the card's outline above.
              className={cn(
                'relative mt-1.5 cursor-pointer px-4 py-3.5 text-center transition-[filter] duration-150 ease-out hover:brightness-125 focus-visible:-outline-offset-2',
              )}
            >
              <span
                data-theme={front.id}
                className="block font-sans text-2xl font-semibold tracking-tight"
                style={{
                  color: front.light ? 'var(--t-bg)' : 'var(--t-text)',
                  WebkitTextStroke: front.light
                    ? '2px var(--t-text)'
                    : '2px var(--t-bg)',
                  paintOrder: 'stroke fill',
                }}
              >
                {front.name}
              </span>
            </button>
          ) : (
            <p
              className="relative mt-1.5 px-4 py-3.5 text-center font-sans text-2xl font-semibold tracking-tight text-text-muted"
              style={{
                WebkitTextStroke: '2px var(--color-bg)',
                paintOrder: 'stroke fill',
              }}
            >
              {t('No matches')}
            </p>
          )}

          {/* What's been typed, under the name as in Omarchy's picker. Its line
            is held while empty, so the deck doesn't move as you start. */}
          <p
            aria-live="polite"
            className={cn(
              'relative flex h-7 items-center',
              !filter && 'invisible',
            )}
          >
            <span className="border border-border-subtle bg-bg px-2 py-0.5 font-mono text-sm whitespace-pre text-text">
              {filter}
            </span>
          </p>

          <button
            type="button"
            data-step
            aria-label={t('Previous theme')}
            onClick={(e) => {
              e.stopPropagation()
              step(-1)
            }}
            className={cn(
              'absolute left-3 top-1/2 flex size-11 cursor-pointer -translate-y-1/2 items-center justify-center border border-border-subtle bg-bg text-text transition-colors duration-150 ease-out hover:bg-surface-2 sm:left-6',
              themes.length < 2 && 'invisible',
            )}
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <button
            type="button"
            data-step
            aria-label={t('Next theme')}
            onClick={(e) => {
              e.stopPropagation()
              step(1)
            }}
            className={cn(
              'absolute right-3 top-1/2 flex size-11 cursor-pointer -translate-y-1/2 items-center justify-center border border-border-subtle bg-bg text-text transition-colors duration-150 ease-out hover:bg-surface-2 sm:right-6',
              themes.length < 2 && 'invisible',
            )}
          >
            <ChevronRightIcon className="size-5" />
          </button>

          {/* For screen readers: the keys, the theme the arrows brought
            forward, and a way out on touch, where there is no Escape. */}
          <Dialog.Description className="sr-only">
            {t('Left and right arrows browse, Enter applies, Escape closes')}
          </Dialog.Description>
          <p aria-live="polite" className="sr-only">
            {front
              ? t('{name}, {n} of {total}')
                  .replace('{name}', front.name)
                  .replace('{n}', number(at + 1))
                  .replace('{total}', number(themes.length))
              : t('No matches')}
          </p>
          <Dialog.Close tabIndex={-1} className="sr-only">
            {t('Close')}
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
