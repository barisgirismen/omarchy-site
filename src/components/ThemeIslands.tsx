import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { TransitionBeforePreparationEvent } from 'astro:transitions/client'
import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { THEME_EVENT, readTheme, switchTheme } from '@/lib/theme'
import { PALETTE_ROWS, isLight } from '@/lib/theme-directory'
import type { PaletteKey } from '@/lib/theme-directory'
import { cn } from '@/lib/utils'

/** Copy a swatch's value, and say so for a moment. */
function useCopy() {
  const [copied, setCopied] = useState<PaletteKey | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async (key: PaletteKey, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(null), 1500)
    } catch {
      // No clipboard (permissions, http): the value stays on screen to select.
    }
  }
  return { copied, copy }
}

/**
 * A theme's palette from its colors.toml: accent, background and
 * foreground, then the terminal colors over their bright variants. Each
 * swatch copies its value. The keys are the file's own, so they stay as
 * they're written there.
 */
export function PaletteSwatches({
  colors,
}: {
  colors: Partial<Record<PaletteKey, string>>
}) {
  const { copied, copy } = useCopy()
  return (
    <div className="flex flex-col gap-5">
      {PALETTE_ROWS.map((row, r) => (
        <ul
          key={r}
          className={cn(
            'grid gap-x-3 gap-y-4',
            r === 0 ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-6',
          )}
        >
          {row.map((key) => {
            const value = colors[key]
            if (!value) return null
            const done = copied === key
            return (
              <li key={key} className="min-w-0">
                <button
                  type="button"
                  onClick={() => copy(key, value)}
                  aria-label={`${key} ${value}, ${t('copy')}`}
                  className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span
                    className={cn(
                      'img-outlined flex items-end p-2 font-mono text-[11px] transition-[scale] duration-150 ease-out group-active:scale-[0.96]',
                      r === 0 ? 'h-16' : 'h-12',
                      isLight(value) ? 'text-black/70' : 'text-white/80',
                    )}
                    style={{ background: value }}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'transition-opacity duration-150 ease-out',
                        done
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                      )}
                    >
                      {done ? t('Copied') : t('Copy')}
                    </span>
                  </span>
                  <span className="mt-1.5 block truncate text-xs text-text-muted">
                    {key}
                  </span>
                  <span className="block font-mono text-[13px] text-text">
                    {value}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ))}
      <p className="sr-only" role="status" aria-live="polite">
        {copied ? `${t('Copied')} ${colors[copied]}` : ''}
      </p>
    </div>
  )
}

const megabytes = (bytes: number) =>
  `${number(bytes / 1e6, bytes < 1e7 ? 1 : 0)} MB`

/** Wallpapers shown at first, before "Show all". */
const FIRST = 6

type Wallpaper = { file: string; url: string; video: boolean }

/** A tile's picture, or its video's first frame, fetched once the tile nears
 *  the window. A browser starts lazy pictures a screen or more ahead, too
 *  early for files this large, but not while they're hidden. On paper and
 *  without JavaScript they never are. For a video, the element only reads
 *  the start of the file. */
function Still({ file, url, video }: Wallpaper) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true)
          watch.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={box} className="img-outlined aspect-video bg-bg-deep">
      {!video ? (
        <img
          src={url}
          alt={file}
          width={1920}
          height={1080}
          loading="lazy"
          decoding="async"
          className={cn(
            'size-full object-cover',
            !near && 'hidden noscript:block print:block',
          )}
        />
      ) : near ? (
        <video
          src={`${url}#t=0.1`}
          preload="metadata"
          muted
          playsInline
          aria-label={file}
          className="size-full object-cover"
        />
      ) : null}
    </div>
  )
}

/**
 * The router swaps pages without unloading, so pictures still arriving would
 * hold up the next page. Dropping their addresses stops them, except in
 * Safari, which downloads what it has begun to the end.
 */
function useStopOnLeave(list: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let later = 0
    const stop = () => {
      clearTimeout(later)
      for (const img of list.current?.querySelectorAll('img') ?? []) {
        if (img.complete) continue
        img.hidden = true
        img.removeAttribute('src')
      }
    }
    const resume = () => {
      for (const img of list.current?.querySelectorAll('img') ?? []) {
        if (img.hasAttribute('src')) continue
        img.src = img.closest('a')!.href
        img.hidden = false
      }
    }
    const leave = (event: Event) => {
      const change = event as TransitionBeforePreparationEvent
      stop()
      // The page stays after all when another click ends this change, or
      // when the address isn't a page and is left to the browser. Safari
      // cancels what starts just as it takes over, hence the wait.
      change.signal.addEventListener('abort', resume)
      const load = change.loader
      change.loader = async () => {
        await load()
        if (change.defaultPrevented && !change.signal.aborted)
          later = window.setTimeout(resume, 100)
      }
    }
    document.addEventListener('astro:before-preparation', leave)
    // Again for the pictures that came near after the click.
    document.addEventListener('astro:before-swap', stop)
    return () => {
      clearTimeout(later)
      document.removeEventListener('astro:before-preparation', leave)
      document.removeEventListener('astro:before-swap', stop)
    }
  }, [list])
}

/**
 * A theme's wallpapers and video wallpapers, straight from its repository
 * at the commit the registry checked. They're full-size files, often
 * several megabytes each, so each loads only as it nears the window, a
 * video as its first frame, and the rest wait for "Show all".
 */
export function Wallpapers({
  items,
  bytes,
}: {
  items: Wallpaper[]
  bytes: number
}) {
  const [all, setAll] = useState(false)
  const grid = useRef<HTMLUListElement>(null)
  useStopOnLeave(grid)
  const list = all ? items : items.slice(0, FIRST)
  const images = items.filter((item) => !item.video).length
  const videos = items.length - images
  const summary = [
    `${number(images)} ${images === 1 ? t('image') : t('images')}`,
    videos
      ? `${number(videos)} ${videos === 1 ? t('video') : t('videos')}`
      : null,
    bytes ? megabytes(bytes) : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div>
      <p className="-mt-2 mb-5 font-mono text-[13px] text-text-muted tabular-nums">
        {summary}
      </p>
      {items.length ? (
        <ul ref={grid} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map(({ file, url, video }) => (
            <li key={file}>
              <a
                href={url}
                title={file}
                className="relative block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Still file={file} url={url} video={video} />
                {video ? (
                  <span className="absolute bottom-1.5 left-1.5 bg-bg/85 px-1.5 py-0.5 font-mono text-[11px] text-text">
                    {t('Video')}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {list.length < items.length ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-4 inline-flex min-h-10 items-center gap-2 border border-border-strong bg-surface px-4 font-mono text-[13px] text-text transition-[background-color,scale] duration-150 ease-out hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96]"
        >
          {t('Show all')}
          <span className="text-text-muted tabular-nums">
            {number(items.length)}
          </span>
        </button>
      ) : null}
    </div>
  )
}

/**
 * Wear one of Omarchy's own themes on this site, through the same switch
 * the theme picker uses. Only offered for the themes the site has.
 */
export function TryOnSite({ id }: { id: string }) {
  const [worn, setWorn] = useState<string | null>(null)
  useEffect(() => {
    setWorn(readTheme())
    const onTheme = (event: Event) =>
      setWorn((event as CustomEvent<string>).detail)
    window.addEventListener(THEME_EVENT, onTheme)
    return () => window.removeEventListener(THEME_EVENT, onTheme)
  }, [])
  const wearing = worn === id
  return (
    <button
      type="button"
      onClick={() => switchTheme(id)}
      aria-pressed={wearing}
      className={cn(
        'inline-flex min-h-10 items-center gap-2 border px-4 font-mono text-[13px] transition-[background-color,border-color,color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96]',
        wearing
          ? 'border-brand bg-brand-fill text-brand-ink'
          : 'border-border-strong bg-surface text-text hover:bg-surface-2',
      )}
    >
      {wearing ? t('This site is wearing it') : t('Try it on this site')}
    </button>
  )
}
