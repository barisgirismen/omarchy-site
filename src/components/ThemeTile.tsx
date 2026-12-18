import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { StarIcon } from '@/components/icons'
import { MetaLine } from '@/components/DirectoryToolbar'
import { modeLabel, plainClick } from '@/components/ThemesLayout'
import { directoryHref, previewUrl, themePath } from '@/lib/theme-directory'
import type { ThemeCard } from '@/lib/theme-directory'

/** A theme's colors as a row of small squares: accent, background,
 *  foreground, then the six terminal colors. */
export function Swatches({
  colors,
  className,
}: {
  colors: string[]
  className?: string
}) {
  return (
    <span aria-hidden="true" className={`flex gap-1 ${className ?? ''}`}>
      {colors.map((color, i) => (
        <span
          key={i}
          className="img-outlined size-3"
          style={{ background: color }}
        />
      ))}
    </span>
  )
}

const authorLink =
  'relative text-text-muted underline-offset-4 decoration-border-strong transition-colors duration-150 ease-out hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

function Stars({ stars }: { stars: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-text-muted tabular-nums">
      <StarIcon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{t('Stars')}</span>
      {number(stars)}
    </span>
  )
}

/** Who made a theme, a link to their themes; on the directory it filters
 *  in place (onAuthor). The themes Omarchy ships say so instead. */
function Author({
  theme,
  onAuthor,
}: {
  theme: ThemeCard
  onAuthor?: (author: string) => void
}) {
  if (theme.stock || !theme.author)
    return <span className="text-text-muted">{t('Ships with Omarchy')}</span>
  return (
    <a
      href={directoryHref({ author: theme.author })}
      onClick={
        onAuthor
          ? (event) => {
              if (!plainClick(event)) return
              event.preventDefault()
              onAuthor(theme.author ?? '')
            }
          : undefined
      }
      className={authorLink}
    >
      {theme.author}
    </a>
  )
}

/**
 * A theme in a grid: its preview, name, author and colors. The name is the
 * link to its page, stretched over the tile, so the preview is a target
 * too but a screen reader hears only the name. The author sits above that,
 * a link of its own to the author's themes; on the directory it filters in
 * place (onAuthor).
 */
export function ThemeTile({
  theme,
  onAuthor,
}: {
  theme: ThemeCard
  onAuthor?: (author: string) => void
}) {
  return (
    <article className="group relative">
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
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 truncate text-[15px] leading-snug font-medium text-text">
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
      <p className="mt-1 truncate font-mono text-[11px] leading-snug">
        <Author theme={theme} onAuthor={onAuthor} />
      </p>
      <Swatches colors={theme.strip} className="mt-2.5" />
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
 * keeps a link of its own above it, as on a tile.
 */
export function ThemeRow({
  theme,
  onAuthor,
}: {
  theme: ThemeCard
  onAuthor?: (author: string) => void
}) {
  const description = telling(theme)
  return (
    <article className="group relative flex items-center gap-4 py-3.5 sm:gap-5">
      <div
        className="aspect-video w-24 shrink-0 overflow-hidden bg-bg-deep sm:w-32"
        style={theme.ground ? { background: theme.ground } : undefined}
      >
        <img
          src={previewUrl(theme, 480)}
          alt=""
          width={128}
          height={72}
          loading="lazy"
          decoding="async"
          className="img-outlined size-full object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="min-w-0 truncate text-[15px] leading-snug font-medium text-text">
          <a
            href={themePath(theme)}
            className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {theme.name}
          </a>
        </h3>
        <p className="truncate font-mono text-[11px] leading-snug">
          <Author theme={theme} onAuthor={onAuthor} />
        </p>
        {description ? (
          <p className="line-clamp-2 text-[13px] leading-snug text-text-secondary">
            {description}
          </p>
        ) : null}
        <div className="mt-0.5 flex min-w-0 items-center gap-4">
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
          {theme.stars > 0 ? <Stars stars={theme.stars} /> : null}
        </div>
      </div>
      {/* The stretched link's focus ring, drawn around the whole row. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 inset-y-0 group-has-[h3_a:focus-visible]:outline-2 group-has-[h3_a:focus-visible]:-outline-offset-2 group-has-[h3_a:focus-visible]:outline-ring"
      />
    </article>
  )
}
