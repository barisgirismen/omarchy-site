import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { StarIcon } from '@/components/icons'
import { plainClick } from '@/components/ThemesLayout'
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
        <h3 className="min-w-0 truncate text-[13px] leading-snug font-medium text-text">
          <a
            href={themePath(theme.slug)}
            className="underline-offset-4 decoration-border-strong group-hover:underline focus-visible:outline-none"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {theme.name}
          </a>
        </h3>
        {theme.stars > 0 ? (
          <span className="flex shrink-0 items-center gap-1 text-xs text-text-muted tabular-nums">
            <StarIcon className="size-3" aria-hidden="true" />
            <span className="sr-only">{t('GitHub stars')}</span>
            {number(theme.stars)}
          </span>
        ) : null}
      </div>
      <p className="mt-0.5 truncate text-xs leading-snug">
        {theme.stock || !theme.author ? (
          <span className="text-text-muted">{t('Ships with Omarchy')}</span>
        ) : (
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
        )}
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
