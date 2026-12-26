import type { ReactNode } from 'react'
import { detailLinkClass } from '@/components/DirectoryToolbar'
import { ArrowUpRightIcon, GithubIcon } from '@/components/icons'
import { MakerAvatar } from '@/components/makers/MakerAvatar'
import { t } from '@/i18n/site'
import { makerHref } from '@/lib/makers'
import { cn } from '@/lib/utils'

/** Its code: the first thing to look at after the name, so it's a filled
 *  button at the end of the title's row. On a phone it's under the
 *  description, which leaves a long name the whole width. */
function RepoButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="mt-5 inline-flex h-11 items-center justify-center gap-2 justify-self-start bg-text px-4 font-mono text-[14px] font-medium text-bg transition-[background-color,scale] duration-150 ease-out hover:bg-text/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] sm:col-start-2 sm:row-start-1 sm:mt-0 sm:h-10"
    >
      <GithubIcon className="size-[18px] shrink-0" />
      {t('GitHub')}
      <span className="sr-only"> {t('(opens in a new tab)')}</span>
      <ArrowUpRightIcon className="size-3.5 shrink-0 rtl:-scale-x-100" />
    </a>
  )
}

/**
 * The top of a theme's and a plugin's page: its name with its repository at
 * the end of the row, who made it, and what it says about itself, as wide as
 * the page.
 */
export function DetailIntro({
  title,
  maker,
  credit,
  marks,
  description,
  repo,
}: {
  title: string
  /** The maker's GitHub username, which leads to everything they've made. */
  maker?: string | null
  /** Who made it, where that isn't a maker with a page. */
  credit?: ReactNode
  /** After its name. */
  marks?: ReactNode
  description?: string | null
  repo?: string | null
}) {
  return (
    <div className="grid gap-x-6 sm:grid-cols-[minmax(0,1fr)_auto]">
      <h1 className="text-[32px] leading-tight font-semibold tracking-tight text-balance wrap-anywhere text-text">
        {title}
        {marks ? (
          // Joined to the last word, so a long name never leaves them alone
          // on a line.
          <>
            {'\u2060\u00a0'}
            <span className="ms-1.5 whitespace-nowrap">{marks}</span>
          </>
        ) : null}
      </h1>
      <p className="mt-3 flex font-mono text-[16px] leading-snug text-text-secondary sm:col-span-2">
        {maker ? (
          <a
            href={makerHref(maker)}
            className={cn(detailLinkClass, 'flex min-w-0 items-center')}
          >
            <MakerAvatar login={maker} size={40} className="me-3" />
            <span className="sr-only">{t('by')} </span>
            <span className="truncate">{maker}</span>
          </a>
        ) : (
          credit
        )}
      </p>
      {description ? (
        <p className="mt-4 text-[15px] leading-relaxed text-text-secondary sm:col-span-2">
          {description}
        </p>
      ) : null}
      {repo ? <RepoButton href={repo} /> : null}
    </div>
  )
}
