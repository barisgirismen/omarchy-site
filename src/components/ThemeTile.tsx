import { t } from '@/i18n/site'
import { cn } from '@/lib/utils'
import { number } from '@/i18n/format'
import { StarIcon } from '@/components/icons'
import { MetaLine, tileTitleClass } from '@/components/DirectoryToolbar'
import { modeLabel } from '@/components/ThemesLayout'
import { MakerAvatar, makerLinkClass } from '@/components/makers/MakerAvatar'
import { makerHref } from '@/lib/makers'
import { previewUrl, themePath } from '@/lib/theme-directory'
import type { ThemeCard } from '@/lib/theme-directory'

/** A theme's colors as a row of small squares: accent, background,
 *  foreground, then the six terminal colors. */
export function Swatches({
  colors,
  ribbon = false,
  className,
}: {
  colors: string[]
  ribbon?: boolean
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={ribbon ? 'flex h-2' : `flex gap-1 ${className ?? ''}`}
    >
      {colors.map((color, i) => (
        <span
          key={i}
          className={ribbon ? 'flex-1' : 'img-outlined size-3'}
          style={{ background: color }}
        />
      ))}
    </span>
  )
}

function Stars({ stars }: { stars: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-text-secondary tabular-nums">
      <StarIcon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{t('Stars')}</span>
      {number(stars)}
    </span>
  )
}

/** Who made a theme, with their GitHub picture, a link to their maker's
 *  page. The themes Omarchy ships say so instead. */
function Author({ theme }: { theme: ThemeCard }) {
  if (theme.stock || !theme.author)
    return <span className="text-text-muted">{t('Ships with Omarchy')}</span>
  return (
    <a href={makerHref(theme.author)} className={makerLinkClass}>
      <MakerAvatar login={theme.author} size={16} />
      <span className="truncate">{theme.author}</span>
    </a>
  )
}

type ThemeProps = { theme: ThemeCard; showAuthor?: boolean }

/**
 * A theme in a grid: its preview, name, author and colors. The name is the
 * link to its page, stretched over the tile, so the preview is a target
 * too but a screen reader hears only the name. The author sits above that,
 * a link of its own to their maker's page. On that page there's only the
 * name, in a box as tall as the navbar.
 */
export function ThemeTile({ theme, showAuthor = true }: ThemeProps) {
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col bg-surface ring-1 ring-text/15 hover:ring-brand',
        showAuthor ? 'pb-3' : 'max-sm:pb-2.5',
      )}
    >
      <div
        className="aspect-video overflow-hidden bg-bg-deep"
        style={theme.ground ? { background: theme.ground } : undefined}
      >
        <img
          src={previewUrl(theme, 480)}
          alt=""
          width={480}
          height={270}
          loading="lazy"
          decoding="async"
          className="img-outlined size-full object-cover"
        />
      </div>
      <Swatches colors={theme.strip} ribbon />
      <div
        className={cn(
          'flex items-center justify-between gap-2 px-4',
          showAuthor
            ? 'pt-3.5'
            : 'flex-1 py-1 sm:min-h-(--nav-h) max-sm:pb-0 max-sm:flex-col max-sm:items-start max-sm:justify-center max-sm:gap-1 max-sm:px-3 max-sm:pt-2',
        )}
      >
        <h3 className={tileTitleClass(!showAuthor)}>
          <a
            href={themePath(theme)}
            className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {theme.name}
          </a>
        </h3>
        {theme.stars > 0 ? <Stars stars={theme.stars} /> : null}
      </div>
      {showAuthor && (
        <p className="mx-4 mt-1 flex min-w-0 font-mono text-xs leading-snug">
          <Author theme={theme} />
        </p>
      )}
      {/* The stretched link's focus ring, drawn around the whole tile. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1.5 group-has-[h3_a:focus-visible]:outline-2 group-has-[h3_a:focus-visible]:outline-ring"
      />
    </article>
  )
}

/** A description worth showing: not just "X theme for Omarchy", which
 *  says no more than the name beside it. */
const GENERIC = /^\s*[\w\s.&-]*\btheme\b[\w\s]*\bomarchy\b[\w\s]*\.?\s*$/i
const telling = (theme: ThemeCard) =>
  theme.description && !GENERIC.test(theme.description)
    ? theme.description
    : null

/**
 * A theme in the list view, laid out as a plugin's row is: a preview, its
 * name, its author under it, up to two lines of what it says about
 * itself, then its colors, whether it's dark or light, its tags and its
 * stars. The name's link is stretched over the whole row; the author
 * keeps a link of its own above it, to their maker's page, as on a tile.
 */
export function ThemeRow({ theme, showAuthor = true }: ThemeProps) {
  const description = telling(theme)
  return (
    <article className="group relative flex gap-4 py-5 sm:gap-6">
      {/* The row is as tall as its picture: name and maker at the top,
          the colors and tags level with its bottom edge. */}
      <div
        className={cn(
          'aspect-video w-32 shrink-0 self-start overflow-hidden bg-bg-deep sm:w-60',
          !showAuthor && 'max-sm:w-24',
        )}
        style={theme.ground ? { background: theme.ground } : undefined}
      >
        <img
          src={previewUrl(theme, 480)}
          alt=""
          width={240}
          height={135}
          loading="lazy"
          decoding="async"
          className="img-outlined size-full object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col sm:min-h-[135px]">
        <div className="flex min-w-0 items-baseline gap-4">
          <h3 className="min-w-0 flex-1 truncate text-base leading-snug font-medium text-text">
            <a
              href={themePath(theme)}
              className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
            >
              <span className="absolute inset-0" aria-hidden="true" />
              {theme.name}
            </a>
          </h3>
          {theme.stars > 0 ? <Stars stars={theme.stars} /> : null}
        </div>
        {showAuthor && (
          <p className="mt-1 flex min-w-0 font-mono text-[11px] leading-snug">
            <Author theme={theme} />
          </p>
        )}
        {description ? (
          <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-text-secondary">
            {description}
          </p>
        ) : null}
        <div className="mt-auto flex min-w-0 items-center gap-4 pt-3">
          <Swatches colors={theme.strip} className="shrink-0" />
          {/* One line: tags that don't fit on it are left off rather
              than wrapping under the colors. */}
          <MetaLine className="h-[1.375em] flex-1 text-[11px]">
            <span>{modeLabel(theme.mode)}</span>
            {theme.video ? <span>{t('Video wallpaper')}</span> : null}
            {theme.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="min-w-0 truncate">
                {tag}
              </span>
            ))}
          </MetaLine>
        </div>
      </div>
      {/* The stretched link's focus ring, drawn around the whole row. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 inset-y-1 group-has-[h3_a:focus-visible]:outline-2 group-has-[h3_a:focus-visible]:-outline-offset-2 group-has-[h3_a:focus-visible]:outline-ring"
      />
    </article>
  )
}
