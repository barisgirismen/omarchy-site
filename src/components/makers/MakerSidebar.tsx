import { useEffect, useRef, useState } from 'react'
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
import { dividedClass } from '@/components/DirectoryToolbar'
import { sideLinkClass, sideListClass } from '@/components/ManualLayout'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { MakerFactsRow, sectionsOf } from '@/components/makers/MakerFacts'
import type { MakerSection } from '@/components/makers/MakerFacts'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { avatarUrl, githubUrl } from '@/lib/makers'
import type { Maker } from '@/lib/makers'
import { cn } from '@/lib/utils'

/**
 * The section on show: the last whose heading has come up past the middle
 * of the window, or the first. One picked from the list stays marked until
 * the page is next scrolled, as a short last section may not reach that far.
 */
function useSectionOnShow(sections: Array<MakerSection>) {
  const ids = sections.map((section) => section.id).join()
  const [active, setActive] = useState(sections[0]?.id)
  const picked = useRef(false)
  useEffect(() => {
    let frame = 0
    let settle = 0
    const update = () => {
      frame = 0
      if (picked.current) {
        clearTimeout(settle)
        settle = window.setTimeout(() => (picked.current = false), 150)
        return
      }
      const [first, ...rest] = ids.split(',') as Array<MakerSection['id']>
      setActive(
        rest.reverse().find((id) => {
          const heading = document.getElementById(id)
          return heading
            ? heading.getBoundingClientRect().top < innerHeight / 2
            : false
        }) ?? first,
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      removeEventListener('scroll', schedule)
      removeEventListener('resize', schedule)
    }
  }, [ids])
  const pick = (id: MakerSection['id']) => {
    picked.current = true
    setActive(id)
  }
  return [active, pick] as const
}

/** Their themes and plugins, each with how many, linking to its section. */
function SectionLinks({ maker }: { maker: Maker }) {
  const sections = sectionsOf(maker)
  const [active, pick] = useSectionOnShow(sections)
  return (
    <nav aria-label={t('On this page')}>
      <ol className="max-lg:flex max-lg:gap-2">
        {sections.map(({ id, label, count }) => {
          const on = id === active
          return (
            <li key={id} className="max-lg:flex-1">
              <a
                href={`#${id}`}
                aria-current={on ? 'location' : undefined}
                onClick={() => pick(id)}
                className={cn(
                  sideLinkClass,
                  'flex items-baseline justify-between gap-3 max-lg:min-h-11 max-lg:items-center max-lg:border max-lg:border-border-subtle max-lg:px-3 max-lg:text-text',
                  on && 'lg:bg-surface-2 lg:font-medium lg:text-text',
                )}
              >
                <span className="truncate">{label}</span>
                <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
                  {number(count)}
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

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

/** Something they say of themselves, in their own words, set as the links
 *  under it are. */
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

/** Where they are and work, and where to find them: GitHub, then what else
 *  they give there. */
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
        href={githubUrl(maker.login)}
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

/** In the left column the picture is as wide as the column's text, from where
 *  the names start to where the counts end. */
const avatarClass = 'size-18 shrink-0 lg:aspect-square lg:h-auto lg:w-full'

/** Back to the list, whichever way they came: last in the left column, as
 *  what isn't about the page is on the directories, and on a phone after the
 *  maker's work, as All news is after a post. */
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
  'font-sans text-[14px] leading-normal wrap-anywhere text-pretty text-text-secondary'

/** Their GitHub Sponsors page, if they take sponsors. It asks for something
 *  where the links above only lead somewhere, so it's a button, as wide as
 *  the picture: tinted with its heart's color, as the bar's Install is the
 *  one filled in. */
function SponsorButton({ maker }: { maker: Maker }) {
  if (!maker.links?.sponsor) return null
  return (
    <a
      href={`https://github.com/sponsors/${encodeURIComponent(maker.login)}`}
      target="_blank"
      rel="noreferrer"
      className="mt-3 flex h-10 items-center justify-center gap-2 border border-tn-red/40 bg-tn-red/12 px-5 font-mono text-[13px] text-text transition-[background-color,border-color,scale] duration-150 ease-out hover:border-tn-red/60 hover:bg-tn-red/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] max-lg:mb-7 max-lg:h-11 max-lg:w-fit lg:mx-2 lg:mb-4"
    >
      <HeartFilledIcon className="size-4 shrink-0 text-tn-red" />
      {t('Sponsor')}
    </a>
  )
}

/** The left column's place and scroller, as the directories' lists have. */
function Column({ children }: { children: ReactNode }) {
  return (
    <aside
      aria-label={t('Makers')}
      data-manual-toc
      suppressHydrationWarning
      className={sideListClass}
    >
      <ScrollArea
        className="h-auto max-h-[calc(100dvh-var(--nav-h)-5rem)] [&>[data-slot=scroll-area-viewport]]:max-h-[calc(100dvh-var(--nav-h)-5rem)]"
        scrollFade
      >
        <div className="pr-[calc(var(--nav-split-inset,2rem)-0.5rem)]">
          {children}
        </div>
      </ScrollArea>
    </aside>
  )
}

/**
 * Who the maker is, in the left column: their picture, name and bio, where
 * they are and their links. Their work's sections and numbers are in the right
 * column (MakerFacts.tsx); on windows too narrow for one, the sections are
 * under the links and the numbers over the work. It stays in place while their work scrolls. Its text starts where the links'
 * does, half a rem in from their hover fill.
 */
export function MakerSidebar({ maker }: { maker: Maker }) {
  return (
    <Column>
      <div className="px-2">
        <Avatar login={maker.login} />
        <h1 className={cn(nameClass, 'mt-4')}>{maker.name ?? maker.login}</h1>
        {maker.bio ? (
          <p dir="auto" className={cn(bioClass, 'mt-3')}>
            {maker.bio}
          </p>
        ) : null}
      </div>
      <div className="mt-3">
        <OutsideLinks maker={maker} />
        <SponsorButton maker={maker} />
      </div>
      {/* On windows too narrow for the right column, which has these. */}
      {sectionsOf(maker).length > 1 ? (
        <div className={cn(dividedClass, 'sides:hidden')}>
          <SectionLinks maker={maker} />
        </div>
      ) : null}
      <div className={dividedClass}>
        <AllMakers />
      </div>
    </Column>
  )
}

/** The same on a phone or tablet, above their work. With only one kind, its
 *  section is right below, so there's nothing to jump to. */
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
      <div className="mt-2">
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
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-6 h-4 w-full" />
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
