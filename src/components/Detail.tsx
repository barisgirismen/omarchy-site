import type { ReactNode } from 'react'
import { ArrowUpRightIcon, GithubIcon } from '@/components/icons'
import { MakerAvatar } from '@/components/MakerAvatar'
import { date } from '@/i18n/format'
import { t } from '@/i18n/site'
import { cn } from '@/lib/utils'

/** The top of a theme's and a plugin's page. On a phone its repository is
 *  under the description, so a long name has the whole width. */
export function DetailIntro({
  title,
  maker,
  makerHref,
  credit,
  marks,
  description,
  repo,
}: {
  title: string
  /** The maker's GitHub username, and where it leads. */
  maker?: string | null
  makerHref?: string
  /** Who made it, where that's nobody on GitHub. */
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
          // Joined to the last word, or a long name leaves them on a line.
          <>
            {'\u2060\u00a0'}
            <span className="ms-1.5 whitespace-nowrap">{marks}</span>
          </>
        ) : null}
      </h1>
      <p className="mt-3 flex font-mono text-[16px] leading-snug text-text-secondary sm:col-span-2">
        {maker ? (
          <a
            href={makerHref}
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
        <p
          dir="auto"
          className="mt-4 text-[15px] leading-relaxed text-text-secondary sm:col-span-2 rtl:text-right"
        >
          {description}
        </p>
      ) : null}
      {repo ? (
        <a
          href={repo}
          rel="noreferrer"
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 justify-self-start bg-text px-4 font-mono text-[14px] font-medium text-bg transition-[background-color,scale] duration-150 ease-out hover:bg-text/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] sm:col-start-2 sm:row-start-1 sm:mt-0 sm:h-10"
        >
          <GithubIcon className="size-[18px] shrink-0" />
          {t('GitHub')}
          <ArrowUpRightIcon className="size-3.5 shrink-0 rtl:-scale-x-100" />
        </a>
      ) : null}
    </div>
  )
}

/** A heading as the manual's are, inside a .prose block. */
export function ManualHeading({
  id,
  level = 2,
  children,
}: {
  id: string
  level?: 2 | 3
  children: ReactNode
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  return (
    <Heading id={id}>
      <a className="manual__heading-link" href={`#${id}`}>
        {children}
        <span className="manual__hash" aria-hidden="true">
          #
        </span>
      </a>
    </Heading>
  )
}

/** The same on a detail page, which isn't one. */
export function DetailHeading({
  id,
  children,
}: {
  id: string
  children: ReactNode
}) {
  return (
    <div className="prose [&>h2]:mx-0! [&>h2]:max-w-none!">
      <ManualHeading id={id}>{children}</ManualHeading>
    </div>
  )
}

export const detailLinkClass =
  'text-text underline decoration-border-strong underline-offset-3 transition-colors duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

export const tagChipClass =
  'flex min-h-8 items-center border border-text/15 bg-surface px-2.5 font-mono text-[12px] text-text-secondary transition-colors duration-150 ease-out hover:border-brand hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11'

/** A date or a full timestamp as a day: "Mar 4, 2026". */
export const shortDay = (value: string) =>
  date(
    'shortDate',
    new Date(value.length === 10 ? `${value}T00:00:00Z` : value),
  )

export function ExternalLink({
  href,
  className = detailLinkClass,
  children,
}: {
  href: string
  className?: string
  children: ReactNode
}) {
  return (
    <a href={href} rel="noreferrer" className={className}>
      {children}
      {/* Joined to the text, so the arrow never wraps onto a line alone. */}
      <span className="whitespace-nowrap">
        &#8288;
        <ArrowUpRightIcon className="ms-1 inline size-3.5 -translate-y-px align-middle text-text-muted rtl:-scale-x-100" />
      </span>
    </a>
  )
}

/** A page's details on a phone or tablet. */
export function DetailFacts({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] border-t border-border-subtle text-[14px]">
      {children}
    </dl>
  )
}

export function DetailFact({
  term,
  mono,
  children,
}: {
  term: string
  mono?: boolean
  children: ReactNode
}) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid border-b border-border-subtle py-2.5">
      <dt className="pe-6 font-mono text-[12px] leading-6 text-text-muted">
        {term}
      </dt>
      <dd
        className={cn(
          'min-w-0 leading-6 break-words text-text',
          mono && 'font-mono text-[13px] tabular-nums',
        )}
      >
        {children}
      </dd>
    </div>
  )
}

/** A page's details in a side column. In the left one they start where its
 *  links do. */
export function SideFacts({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <section aria-label={label} className="mt-8 first:mt-0">
      <p className="mb-2 py-1.5 ps-3 [[data-manual-toc]_&]:ps-2 font-mono text-[13px] leading-[18px] text-text-muted">
        {label}
      </p>
      <dl>{children}</dl>
    </section>
  )
}

export function SideFact({
  term,
  mono,
  children,
}: {
  term: ReactNode
  mono?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 pe-2 ps-3 [[data-manual-toc]_&]:ps-2 text-[13px] leading-[18px]">
      <dt className="shrink-0 font-mono text-[12px] text-text-muted">{term}</dt>
      <dd
        className={`min-w-0 text-end break-words text-text ${mono ? 'font-mono text-[12px] tabular-nums' : ''}`}
      >
        {children}
      </dd>
    </div>
  )
}
