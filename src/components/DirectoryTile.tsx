import type { ReactNode } from 'react'
import { StarIcon } from '@/components/icons'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { cn } from '@/lib/utils'

/** A theme's or a plugin's card. The name is the link, stretched over the
 *  card, so a screen reader hears only the name. Beside others by the same
 *  maker there's no maker's line, and the name has room for two. */
export function DirectoryTile({
  href,
  name,
  marks,
  stars,
  picture,
  maker,
  about,
}: {
  href: string
  name: string
  /** What a plugin has earned, at the end of its maker's line, or its name's. */
  marks?: ReactNode
  stars: number
  picture: ReactNode
  maker: ReactNode
  about: ReactNode
}) {
  return (
    <article className="group relative flex h-full flex-col bg-surface ring-1 ring-text/15 hover:ring-brand">
      {picture}
      <div className="flex flex-col gap-1 px-3 pt-2.5 sm:px-4 sm:pt-3.5">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-1.5">
            <h3
              className={cn(
                'line-clamp-2 min-w-0 text-sm leading-[18px] font-[560] text-text sm:text-[17px] sm:leading-5',
                maker && 'sm:line-clamp-1 sm:break-all',
              )}
            >
              <a
                href={href}
                className="decoration-border-strong underline-offset-3 group-hover:underline group-has-[.maker-link:hover]:no-underline focus-visible:outline-none"
              >
                <span className="absolute inset-0" aria-hidden="true" />
                {name}
              </a>
            </h3>
            {maker || !marks ? null : (
              <span className="flex h-[18px] shrink-0 items-center sm:h-5">
                {marks}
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
            {marks}
          </div>
        ) : null}
      </div>
      {/* In its maker's words, so not in the site's direction. */}
      <p
        dir="auto"
        className={cn(
          'mx-3 mt-1.5 mb-3 line-clamp-2 font-sans text-[13px] leading-[18px] text-text-secondary sm:mx-4 sm:mb-3.5 sm:text-sm sm:leading-5 rtl:text-right',
          maker && 'min-h-9 sm:mt-2.5 sm:min-h-10',
        )}
      >
        {about}
      </p>
      {/* The link's focus ring, round the whole card. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1.5 group-has-[h3_a:focus-visible]:outline-2 group-has-[h3_a:focus-visible]:outline-ring"
      />
    </article>
  )
}
