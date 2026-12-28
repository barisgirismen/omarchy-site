import type { ReactNode } from 'react'
import {
  ArrowLeftIcon,
  BriefcaseIcon,
  GithubIcon,
  HeartFilledIcon,
  LinkedinIcon,
  MapPinIcon,
  XIcon,
} from '@/components/icons'
import { GlobeIcon } from '@/components/icons/GlobeIcon'
import { dividedClass } from '@/components/DirectoryNav'
import { avatarUrl } from '@/components/MakerAvatar'
import { sideLinkClass, sideListClass } from '@/components/ManualLayout'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  MakerFactsRow,
  SectionLinks,
  sectionsOf,
} from '@/components/makers/MakerFacts'
import { t } from '@/i18n/site'
import type { Maker } from '@/lib/makers'
import { cn } from '@/lib/utils'

function OutsideLink({
  href,
  icon,
  site,
  children,
}: {
  href: string
  icon: ReactNode
  /** Where it goes, said before the name on it. */
  site?: string
  children: string
}) {
  return (
    <li className="min-w-0">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className={cn(
          sideLinkClass,
          'flex items-center gap-2 max-lg:min-h-11 max-lg:px-0 max-lg:hover:bg-transparent',
        )}
      >
        {icon}
        {site ? <span className="sr-only">{site} </span> : null}
        <span className="truncate">{children}</span>
      </a>
    </li>
  )
}

/** Sites that hold many people's pages, where the page says whose. */
const SHARED_SITES =
  /^(?:[a-z-]+\.)?(?:github|linkedin|youtube|instagram|facebook|twitch|bsky|threads|gitlab|buymeacoffee|ko-fi|boosty|linktr|lnk|zil|tinyurl|leetcode|quora|nexusmods|udemy|reddit|medium|patreon|artstation|codewars|mastodon|about|t|youtu)\.(?:com|net|tv|app|to|ee|bio|ink|me|be|social)$/

/** A website in short: its host, and the page too on a shared site
 *  ("youtube.com/fknight"). */
function siteName(website: string) {
  const { hostname, pathname } = new URL(website)
  const host = hostname.replace(/^www\./, '')
  return SHARED_SITES.test(host) ? host + pathname.replace(/\/$/, '') : host
}

function Fact({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <li className="flex min-w-0 items-start gap-2 px-2 py-1.5 text-[13px] leading-[18px] text-text-secondary max-lg:min-h-11 max-lg:items-center max-lg:px-0">
      {icon}
      <span dir="auto" className="min-w-0 wrap-anywhere">
        {children}
      </span>
    </li>
  )
}

function OutsideLinks({ maker }: { maker: Maker }) {
  const { x, linkedin, website } = maker.links ?? {}
  return (
    <ul className="max-lg:flex max-lg:flex-wrap max-lg:gap-x-5">
      {maker.location ? (
        <Fact icon={<MapPinIcon className="size-4 shrink-0 lg:mt-px" />}>
          {maker.location}
        </Fact>
      ) : null}
      {maker.company ? (
        <Fact icon={<BriefcaseIcon className="size-4 shrink-0 lg:mt-px" />}>
          {maker.company.replace(/^@(?=[\w-]+$)/, '')}
        </Fact>
      ) : null}
      <OutsideLink
        href={`https://github.com/${encodeURIComponent(maker.login)}`}
        icon={<GithubIcon className="size-4 shrink-0" />}
        site="GitHub"
      >
        {maker.login}
      </OutsideLink>
      {x ? (
        <OutsideLink
          href={`https://x.com/${x}`}
          icon={<XIcon className="size-4 shrink-0" />}
          site="X"
        >
          {x}
        </OutsideLink>
      ) : null}
      {linkedin ? (
        <OutsideLink
          href={`https://www.linkedin.com/${linkedin}/`}
          icon={<LinkedinIcon className="size-4 shrink-0" />}
          site="LinkedIn"
        >
          {decodeURIComponent(linkedin.split('/')[1])}
        </OutsideLink>
      ) : null}
      {website ? (
        <OutsideLink
          href={website}
          icon={<GlobeIcon className="size-4 shrink-0" />}
        >
          {siteName(website)}
        </OutsideLink>
      ) : null}
    </ul>
  )
}

/** In the left column its bottom edge is level with the top of their work,
 *  under the wordmark, the page's title, the room a directory has for its own
 *  line and the section's title. That's within a few percent of square. */
const avatarClass =
  'size-18 shrink-0 lg:h-[calc(26.775rem*950/4131+0.75rem+1.25rem+3.921875rem+2.5rem+1.25rem)] lg:w-full'

export function AllMakers() {
  return (
    <a
      href="/makers/"
      className={cn(
        sideLinkClass,
        'flex items-center gap-2 max-lg:min-h-11 max-lg:w-fit max-lg:px-0 max-lg:hover:bg-transparent',
      )}
    >
      <ArrowLeftIcon className="size-4 shrink-0 rtl:-scale-x-100" />
      {t('All makers')}
    </a>
  )
}

function Avatar({ login }: { login: string }) {
  return (
    <img
      src={avatarUrl(login, 560)}
      alt=""
      width={280}
      height={280}
      decoding="async"
      className={cn(avatarClass, 'img-outlined bg-surface-2 object-cover')}
    />
  )
}

const nameClass =
  'text-2xl leading-tight font-semibold tracking-tight wrap-anywhere text-text'
const bioClass =
  'font-sans text-[14px] leading-normal wrap-anywhere text-pretty text-text-secondary rtl:text-right'

function SponsorButton({ maker }: { maker: Maker }) {
  if (!maker.links?.sponsor) return null
  return (
    <a
      href={`https://github.com/sponsors/${encodeURIComponent(maker.login)}`}
      target="_blank"
      rel="noreferrer"
      className="mt-5 flex h-10 items-center justify-center gap-2 border border-tn-red/40 bg-tn-red/12 px-5 font-mono text-[13px] text-text transition-[background-color,border-color,scale] duration-150 ease-out hover:border-tn-red/60 hover:bg-tn-red/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] max-lg:mb-7 max-lg:h-11 max-lg:w-fit lg:mx-2 lg:mb-4"
    >
      <HeartFilledIcon className="size-4 shrink-0 text-tn-red" />
      {t('Sponsor')}
    </a>
  )
}

function Column({ children }: { children: ReactNode }) {
  return (
    <aside
      aria-label={t('Makers')}
      data-manual-toc
      suppressHydrationWarning
      className={cn(sideListClass, 'lg:flex lg:flex-col')}
    >
      {/* The way back stays in reach at the foot, however long the rest is. */}
      <ScrollArea
        className="h-auto flex-initial [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-7.5rem)]"
        scrollFade
      >
        <div className="pe-[calc(var(--manual-start)-0.5rem)]">{children}</div>
      </ScrollArea>
      <div className="mt-auto pe-[calc(var(--manual-start)-0.5rem)] pt-3 pb-8">
        <AllMakers />
      </div>
    </aside>
  )
}

/** Who the maker is, in the left column. Their work's sections and numbers are
 *  in the right one, or without one under the links. */
export function MakerSidebar({ maker }: { maker: Maker }) {
  return (
    <Column>
      <div className="px-2">
        <Avatar login={maker.login} />
        <h1 className={cn(nameClass, 'mt-4')}>{maker.name ?? maker.login}</h1>
        {maker.bio ? (
          <p dir="auto" className={cn(bioClass, 'mt-1')}>
            {maker.bio}
          </p>
        ) : null}
      </div>
      <div className="mt-4">
        <OutsideLinks maker={maker} />
        <SponsorButton maker={maker} />
      </div>
      <div className={cn(dividedClass, 'px-2 min-[90rem]:hidden')}>
        <MakerFactsRow maker={maker} compact />
      </div>
      {sectionsOf(maker).length > 1 ? (
        <div className={cn(dividedClass, 'min-[90rem]:hidden')}>
          <SectionLinks maker={maker} />
        </div>
      ) : null}
    </Column>
  )
}

/** The same on a phone or tablet, above their work. */
export function MakerHeader({ maker }: { maker: Maker }) {
  return (
    <div className="mb-8 lg:hidden">
      <div className="flex items-center gap-4">
        <Avatar login={maker.login} />
        <div className="min-w-0">
          <h1 className={nameClass}>{maker.name ?? maker.login}</h1>
        </div>
      </div>
      {maker.bio ? (
        <p dir="auto" className={cn(bioClass, 'mt-4')}>
          {maker.bio}
        </p>
      ) : null}
      <div className="mt-4">
        <OutsideLinks maker={maker} />
        <SponsorButton maker={maker} />
      </div>
      <MakerFactsRow maker={maker} className="mt-5" />
      {sectionsOf(maker).length > 1 ? (
        <div className="mt-5">
          <SectionLinks maker={maker} />
        </div>
      ) : null}
    </div>
  )
}

/** Their places while the maker loads, so nothing moves once they're in. */
export function MakerSidebarSkeleton() {
  return (
    <Column>
      <div className="px-2">
        <Skeleton className={avatarClass} />
        <Skeleton className="mt-4 h-7 w-3/4" />
        <Skeleton className="mt-2 h-4 w-full" />
        <Skeleton className="mt-6.5 h-4 w-full" />
        <Skeleton className="mt-3.5 h-4 w-full" />
      </div>
    </Column>
  )
}

export function MakerHeaderSkeleton() {
  return (
    <div className="mb-8 lg:hidden">
      <div className="flex items-center gap-4">
        <Skeleton className={avatarClass} />
        <Skeleton className="h-7 w-44" />
      </div>
      <Skeleton className="mt-4 h-4 w-2/3" />
      <Skeleton className="mt-6 h-11 w-full" />
    </div>
  )
}
