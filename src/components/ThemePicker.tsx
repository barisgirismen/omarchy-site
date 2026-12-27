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

// Geometry from Omarchy's image picker, scaled to fit the window.
const OS = {
  cardW: 768,
  cardH: 475,
  sliceW: 108,
  sliceH: 432,
  spacing: -30,
  skew: 28,
}

const slant = (w: number, h: number, skew: number) =>
  `${skew},0 ${w},0 ${w - skew},${h} 0,${h}`

// The first movement anchors the current theme. Leave 6px of slack at each boundary.
const SCRUB = { edge: 40, minPitch: 32, maxPitch: 96, hysteresis: 6 }

type ScrubAnchor = {
  x: number
  pos: number
  leftPitch: number
  rightPitch: number
}

function scrubAnchor(
  count: number,
  pos: number,
  x: number,
  width: number,
): ScrubAnchor {
  const pitch = (room: number, themes: number) =>
    themes > 0
      ? Math.max(SCRUB.minPitch, Math.min(SCRUB.maxPitch, room / themes))
      : SCRUB.maxPitch
  return {
    x,
    pos,
    leftPitch: pitch(Math.max(0, x - SCRUB.edge), pos),
    rightPitch: pitch(Math.max(0, width - SCRUB.edge - x), count - 1 - pos),
  }
}

function scrubPosition(
  count: number,
  pos: number,
  anchor: ScrubAnchor,
  x: number,
) {
  const centerOf = (at: number) =>
    at >= anchor.pos
      ? anchor.x + (at - anchor.pos) * anchor.rightPitch
      : anchor.x - (anchor.pos - at) * anchor.leftPitch
  const left = pos > 0 ? (centerOf(pos - 1) + centerOf(pos)) / 2 : -Infinity
  const right =
    pos < count - 1 ? (centerOf(pos) + centerOf(pos + 1)) / 2 : Infinity
  if (x >= left - SCRUB.hysteresis && x <= right + SCRUB.hysteresis) return pos
  const raw =
    x >= anchor.x
      ? anchor.pos + Math.round((x - anchor.x) / anchor.rightPitch)
      : anchor.pos - Math.round((anchor.x - x) / anchor.leftPitch)
  return Math.max(0, Math.min(count - 1, raw))
}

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

const themesMatching = (filter: string) => {
  const needle = searchable(filter)
  if (!needle) return SITE_THEMES
  return SITE_THEMES.filter(
    (theme) =>
      searchable(theme.name).includes(needle) || theme.id.includes(needle),
  )
}

const dropWord = (filter: string) => filter.replace(/\S*\s*$/, '')

export function ThemePicker() {
  const portrait = useIsNarrow()
  const [open, setOpen] = useState(false)
  const actions = useRef<Dialog.Root.Actions>(null)
  const [selected, setSelected] = useState(SITE_THEMES[0].id)
  const [filter, setFilter] = useState('')
  const themes = useMemo(() => themesMatching(filter), [filter])
  const at = themes.findIndex((theme) => theme.id === selected)
  const dialogRef = useRef<HTMLDivElement>(null)
  const nameButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  const restoreRing = useRef(false)
  const selectedRef = useRef(selected)
  const filterRef = useRef(filter)

  const select = useCallback((id: string) => {
    selectedRef.current = id
    setSelected(id)
  }, [])

  const anchor = useRef<ScrubAnchor | null>(null)
  const [scrubbing, setScrubbing] = useState(false)
  // Opening under a stationary pointer can itself produce a pointer event.
  const rest = useRef<{ x: number; y: number } | null>(null)
  const disarm = useCallback(() => {
    anchor.current = null
    rest.current = null
    setScrubbing(false)
  }, [])

  const refilter = useCallback(
    (next: string) => {
      // The pointer's anchor is a place in the old list.
      disarm()
      filterRef.current = next
      setFilter(next)
      const found = themesMatching(next)
      if (found.length && !found.some((t) => t.id === selectedRef.current))
        select(found[0].id)
    },
    [select, disarm],
  )

  const openPicker = useCallback(() => {
    const current = readTheme()
    refilter('')
    select(
      SITE_THEMES.some((t) => t.id === current) ? current : SITE_THEMES[0].id,
    )
    const trigger = document.activeElement as HTMLElement | null
    // Preserve the original opener if reopened during the fade.
    if (!dialogRef.current?.contains(trigger)) {
      restoreFocus.current = trigger
      restoreRing.current = trigger?.matches(':focus-visible') ?? false
    }
    setOpen(true)
  }, [refilter, select])

  const close = useCallback(() => setOpen(false), [])

  const swipe = useRef({ id: -1, from: 0, moved: 0 })

  const [view, setView] = useState({ w: 1280, h: 800 })
  const band = useRef<HTMLDivElement>(null)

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
    if (!next || next.id === readTheme()) {
      close()
      return
    }
    // The named picker must be gone before the theme wipe's second snapshot.
    // Commit the close before asking Base UI to skip its exit animation.
    switchTheme(
      next.id,
      () => {
        flushSync(close)
        flushSync(() => actions.current?.unmount())
      },
      { frosted: true },
    )
  }, [close])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229)
        return
      const chord =
        event.code === 'Space' &&
        event.metaKey &&
        event.ctrlKey &&
        event.shiftKey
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
    window.addEventListener(OPEN_PICKER_EVENT, openPicker)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_PICKER_EVENT, openPicker)
    }
  }, [open, openPicker, close])

  // The first paint uses the saved theme without calling applyTheme.
  useEffect(() => {
    paintFavicon()
    return watchChrome()
  }, [])

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(PICKER_STATE_EVENT, { detail: { open } }),
    )
  }, [open])

  // Give the front preview a head start on a slow connection.
  const [frontIn, setFrontIn] = useState(false)
  const warmed = useRef(new Map<string, Promise<void>>())
  const turn = useRef(0)
  const warmAround = useCallback((list: readonly SiteTheme[], at: number) => {
    const now = ++turn.current
    if (!list.length) return
    const warm = (d: number) => {
      const { id } = list[(at + d + list.length * 3) % list.length]
      let ready = warmed.current.get(id)
      if (!ready) {
        const img = new Image()
        img.decoding = 'async'
        img.src = previewSrc(id)
        ready = img.decode?.().catch(() => {}) ?? Promise.resolve()
        warmed.current.set(id, ready)
      }
      return ready
    }
    void warm(0).then(() => {
      if (now !== turn.current) return
      setFrontIn(true)
      ;[1, -1, 2, -2].forEach(warm)
    })
  }, [])
  // On touch screens pointerenter fires at first contact, before the click.
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const warm = () => {
      controller.abort()
      const current = SITE_THEMES.findIndex((t) => t.id === readTheme())
      warmAround(SITE_THEMES, current >= 0 ? current : 0)
    }
    for (const trigger of document.querySelectorAll('[data-theme-trigger]')) {
      trigger.addEventListener('pointerenter', warm, { signal })
      trigger.addEventListener('focus', warm, { signal })
    }
    return () => controller.abort()
  }, [warmAround])
  useEffect(() => {
    if (!open) return
    warmAround(themes, Math.max(0, at))
    return () => {
      turn.current++
    }
  }, [open, themes, at, warmAround])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return
      const typed = filterRef.current
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        disarm()
        step(-1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        disarm()
        step(1)
      } else if (event.key === 'Enter') {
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
        event.preventDefault()
        refilter(typed + event.key)
      }
    }
    // Base UI stops the arrow keys bubbling out of the dialog.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, step, choose, refilter, disarm])

  useEffect(() => {
    if (!open) return
    disarm()
    const measure = () =>
      setView({ w: window.innerWidth, h: window.innerHeight })
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, disarm])

  const front = at >= 0 ? themes[at] : undefined

  const cardW = Math.round(
    portrait
      ? Math.min(view.w * 0.68, 736)
      : Math.min(
          OS.cardW,
          view.w * 0.62,
          (view.h * 0.56 * OS.cardW) / OS.cardH,
        ),
  )
  const cardH = Math.round(
    portrait ? (cardW * 5) / 4 : (cardW * OS.cardH) / OS.cardW,
  )
  const kx = cardW / OS.cardW
  const ky = cardH / OS.cardH
  const sliceW = Math.round(OS.sliceW * kx)
  const sliceH = Math.round(OS.sliceH * ky)
  const spacing = Math.round(OS.spacing * kx)
  const skew = Math.round(OS.skew * ky)
  const pitch = sliceW + spacing
  const cardX = Math.round((view.w - cardW) / 2)
  const reach = Math.min(16, Math.ceil((view.w - cardW) / (2 * pitch)) + 1)

  const scrub = (x: number, y: number) => {
    const el = band.current
    if (!el || !open) return
    const box = el.getBoundingClientRect()
    if (y < box.top || y > box.bottom) {
      disarm()
      return
    }
    if (!rest.current) {
      rest.current = { x, y }
      return
    }
    if (
      !anchor.current &&
      Math.hypot(x - rest.current.x, y - rest.current.y) < 3
    )
      return
    const found = themesMatching(filterRef.current)
    const pos = found.findIndex((t) => t.id === selectedRef.current)
    if (pos < 0) return
    if (!anchor.current) {
      anchor.current = scrubAnchor(found.length, pos, x, box.width)
      setScrubbing(true)
    }
    const next = scrubPosition(found.length, pos, anchor.current, x)
    if (next !== pos) select(found[next].id)
  }

  return (
    <Dialog.Root
      open={open}
      actionsRef={actions}
      onOpenChange={(next, details) => {
        if (next) return
        if (details.reason === 'escape-key' && filterRef.current) {
          details.cancel()
          refilter('')
          return
        }
        close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-(--z-modal) isolate bg-black/55 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] supports-backdrop-filter:backdrop-blur-xs data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup
          ref={dialogRef}
          aria-label={t('Theme picker')}
          initialFocus={nameButton}
          finalFocus={() => {
            // Opening from the phone menu hides the item that held focus.
            const from = restoreFocus.current
            const trigger = from?.closest('#site-menu')
              ? document.querySelector<HTMLElement>(
                  '[aria-controls="site-menu"]',
                )
              : from
            trigger?.focus({
              focusVisible: restoreRing.current,
              preventScroll: true,
            })
            return false
          }}
          // A swipe steps once. Swallow any click it generates on release.
          onPointerDown={(event) => {
            if (event.pointerType !== 'touch') return
            swipe.current = {
              id: event.pointerId,
              from: event.clientX,
              moved: 0,
            }
          }}
          onPointerMove={(event) => {
            if (event.pointerType !== 'touch')
              scrub(event.clientX, event.clientY)
            const drag = swipe.current
            if (event.pointerId !== drag.id) return
            drag.moved = event.clientX - drag.from
          }}
          onPointerLeave={disarm}
          onPointerCancel={() => {
            swipe.current = { id: -1, from: 0, moved: 0 }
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
          className="fixed inset-0 z-(--z-modal) flex touch-none flex-col items-center justify-center outline-none transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] data-closed:pointer-events-none data-closed:**:pointer-events-none data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none"
          style={{ viewTransitionName: 'theme-picker' }}
        >
          <div
            aria-hidden="true"
            onClick={close}
            className="absolute inset-0"
          />

          <div
            ref={band}
            className="pointer-events-none relative w-full"
            style={{ height: cardH }}
          >
            {at >= 0
              ? Array.from({ length: reach * 2 + 1 }, (_, n) => {
                  const offset = n - reach
                  const theme = themes[at + offset]
                  if (!theme) return null
                  const isFront = offset === 0
                  const w = isFront ? cardW : sliceW
                  const h = isFront ? cardH : sliceH
                  const x = isFront
                    ? cardX
                    : offset < 0
                      ? cardX + offset * pitch
                      : cardX + cardW + spacing + (offset - 1) * pitch
                  return (
                    <div
                      key={theme.id}
                      aria-hidden={!isFront}
                      className="absolute"
                      style={{
                        left: x,
                        top: Math.round((cardH - h) / 2),
                        width: w,
                        height: h,
                        zIndex: isFront ? 100 : 50 - Math.abs(offset),
                      }}
                    >
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={(isFront
                          ? t('Use {theme}')
                          : t('Show {theme}')
                        ).replace('{theme}', theme.name)}
                        onClick={() => (isFront ? choose() : select(theme.id))}
                        className="pointer-events-auto absolute inset-0 cursor-pointer bg-bg"
                        style={{
                          clipPath: `polygon(${skew}px 0, 100% 0, calc(100% - ${skew}px) 100%, 0 100%)`,
                        }}
                      >
                        {isFront || frontIn ? (
                          <img
                            src={previewSrc(theme.id)}
                            alt={t('{theme} theme preview').replace(
                              '{theme}',
                              theme.name,
                            )}
                            width={1800}
                            height={1012}
                            draggable={false}
                            onError={(event) => {
                              const img = event.currentTarget
                              if (img.dataset.retried) return
                              img.dataset.retried = 'true'
                              window.setTimeout(() => {
                                img.src = `${previewSrc(theme.id)}?retry`
                              }, 1000)
                            }}
                            className="size-full select-none object-cover"
                          />
                        ) : null}
                        {isFront ? null : (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0"
                            style={{
                              background:
                                'color-mix(in srgb, var(--t-bg) 42%, transparent)',
                            }}
                          />
                        )}
                      </button>
                      <svg
                        aria-hidden="true"
                        width={w}
                        height={h}
                        className="pointer-events-none absolute inset-0 overflow-visible"
                      >
                        <polygon
                          points={slant(w, h, skew)}
                          fill="none"
                          stroke={
                            isFront
                              ? 'var(--t-brand)'
                              : 'var(--t-border-strong)'
                          }
                          strokeWidth={isFront ? 3 : 1}
                          strokeLinejoin="miter"
                        />
                      </svg>
                    </div>
                  )
                })
              : null}
            {/* While scrubbing, a click anywhere in the strip applies the front theme. */}
            <div
              aria-hidden="true"
              onClick={choose}
              className={cn(
                'absolute inset-0 z-[200] cursor-pointer',
                scrubbing ? 'pointer-events-auto' : 'pointer-events-none',
              )}
            />
          </div>

          {front ? (
            <button
              ref={nameButton}
              type="button"
              aria-label={t('Use {theme}').replace('{theme}', front.name)}
              onClick={choose}
              className="relative mt-1.5 cursor-pointer px-4 py-3.5 text-center transition-[filter] duration-150 ease-out hover:brightness-125 focus-visible:-outline-offset-2"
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

          {/* Reserve this line so typing never moves the strip. */}
          <p
            aria-live="polite"
            className={cn(
              'relative flex h-7 max-w-full items-center',
              !filter && 'invisible',
            )}
          >
            <span className="truncate border border-border-subtle bg-bg px-2 py-0.5 font-mono text-sm whitespace-pre text-text">
              {filter}
            </span>
          </p>

          <button
            type="button"
            data-step
            aria-label={t('Previous theme')}
            onClick={() => step(-1)}
            className={cn(
              'absolute left-3 top-1/2 flex size-11 cursor-pointer -translate-y-1/2 items-center justify-center border border-border-subtle bg-bg text-text transition-colors duration-150 ease-out hover:bg-surface-2 z-[300] sm:left-6 pointer-fine:hidden',
              themes.length < 2 && 'invisible',
            )}
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <button
            type="button"
            data-step
            aria-label={t('Next theme')}
            onClick={() => step(1)}
            className={cn(
              'absolute right-3 top-1/2 flex size-11 cursor-pointer -translate-y-1/2 items-center justify-center border border-border-subtle bg-bg text-text transition-colors duration-150 ease-out hover:bg-surface-2 z-[300] sm:right-6 pointer-fine:hidden',
              themes.length < 2 && 'invisible',
            )}
          >
            <ChevronRightIcon className="size-5" />
          </button>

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
