import type { ReactNode } from 'react'
import { StarIcon, VerifiedIcon } from '@/components/icons'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { cn } from '@/lib/utils'

/**
 * A theme or a plugin wherever they're listed, the one card for both: its
 * picture, its name and stars, who made it, then two lines about it. What
 * only one of them has goes in the picture (a theme's colors) or on its own
 * page (a plugin's counts).
 *
 * The name is the link, stretched over the card, so the picture is a target
 * too but a screen reader hears only the name. The maker sits above that, a
 * link of its own. On a maker's page there's no maker to name, so the text
 * comes right under the name.
 */
export function DirectoryTile({
  href,
  name,
  verified = false,
  stars,
  picture,
  maker,
  about,
  profile = false,
}: {
  href: string
  name: string
  /** Marked beside its maker, or its name where that's all there is. */
  verified?: boolean
  stars: number
  /** Drawn from edge to edge, over the text. */
  picture: ReactNode
  /** Who made it; null on a maker's own page, unless others share it. */
  maker: ReactNode
  /** Up to two lines; both are kept in a directory, so its rows are even. */
  about: ReactNode
  profile?: boolean
}) {
  const badge = verified ? (
    <span title={t('Verified')} className="shrink-0 text-brand">
      <VerifiedIcon className="size-4" />
      <span className="sr-only">{t('Verified')}</span>
    </span>
  ) : null
  return (
    <article className="group relative flex h-full flex-col bg-surface ring-1 ring-text/15 hover:ring-brand">
      {picture}
      <div className="flex flex-col gap-1 px-3 pt-2.5 sm:px-4 sm:pt-3.5">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-1.5">
            <h3
              className={cn(
                'line-clamp-2 min-w-0 text-sm leading-[18px] font-[560] text-text sm:text-[17px] sm:leading-5',
                // Beside others by the same maker there's no maker's line, so
                // the box has room for two; elsewhere one keeps a row even.
                !profile && 'sm:line-clamp-1 sm:break-all',
              )}
            >
              <a
                href={href}
                className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
              >
                <span className="absolute inset-0" aria-hidden="true" />
                {name}
              </a>
            </h3>
            {/* On the first line of a name that takes two. */}
            {maker || !badge ? null : (
              <span className="flex h-[18px] shrink-0 items-center sm:h-5">
                {badge}
              </span>
            )}
          </div>
          {stars > 0 ? (
            <span className="flex shrink-0 items-center gap-1 font-mono text-xs leading-[18px] text-text-secondary tabular-nums sm:leading-5">
              <StarIcon className="size-3.5" aria-hidden="true" />
              <span className="sr-only">{t('Stars')}</span>
              {number(stars)}
            </span>
          ) : null}
        </div>
        {maker ? (
          <div className="flex min-w-0 items-center justify-between gap-2 font-mono text-xs leading-4 text-text-muted">
            {maker}
            {badge}
          </div>
        ) : null}
      </div>
      <p
        className={cn(
          'mx-3 mt-1.5 mb-3 line-clamp-2 font-sans text-[13px] leading-[18px] text-text-secondary sm:mx-4 sm:mb-3.5 sm:text-sm sm:leading-5',
          // Right under the name on a profile, nearer to it than the card's
          // edge is; a line down from the maker elsewhere.
          !profile && 'min-h-9 sm:mt-2.5 sm:min-h-10',
        )}
      >
        {about}
      </p>
      {/* The stretched link's focus ring, drawn around the whole card. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1.5 group-has-[h3_a:focus-visible]:outline-2 group-has-[h3_a:focus-visible]:outline-ring"
      />
    </article>
  )
}
