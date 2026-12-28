import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { ManualHeading, detailLinkClass } from '@/components/Detail'
import { PageHeading } from '@/components/PageHeading'
import {
  MakerFactsColumn,
  MakerFactsSkeleton,
} from '@/components/makers/MakerFacts'
import {
  AllMakers,
  MakerHeader,
  MakerHeaderSkeleton,
  MakerSidebar,
  MakerSidebarSkeleton,
} from '@/components/makers/MakerSidebar'
import {
  DirectorySort,
  directoryColumnClass,
  directoryGridClass,
} from '@/components/DirectoryToolbar'
import { ThemeTile } from '@/components/ThemeTile'
import { PluginTile } from '@/components/PluginTile'
import { loadMaker } from '@/astro/directory-client'
import { Skeleton } from '@/components/ui/skeleton'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { releaseHeight } from '@/lib/clean-routes'
import { compareNames } from '@/lib/makers'
import type { Maker } from '@/lib/makers'
import { cn } from '@/lib/utils'

const TEXT = 'text-[15px] leading-relaxed text-pretty text-text-secondary'

type ProfileSort = 'popular' | 'newest' | 'updated' | 'name'
const SORTS: Array<{ value: ProfileSort; label: string }> = [
  { value: 'popular', label: t('Popular') },
  { value: 'newest', label: t('Newest') },
  { value: 'updated', label: t('Recently updated') },
  { value: 'name', label: t('Name') },
]

type Work = {
  name: string
  stars: number
  added?: string | null
  addedAt?: string | null
  updatedAt?: string | null
}
const listedAt = (work: Work) => work.added ?? work.addedAt ?? ''
const byName = (a: Work, b: Work) => compareNames(a.name, b.name)
/** A theme has no day it was updated, so it goes by the day it was listed. */
const ORDERS: Record<ProfileSort, (a: Work, b: Work) => number> = {
  popular: (a, b) => b.stars - a.stars || byName(a, b),
  newest: (a, b) => listedAt(b).localeCompare(listedAt(a)) || byName(a, b),
  updated: (a, b) =>
    (b.updatedAt ?? listedAt(b)).localeCompare(a.updatedAt ?? listedAt(a)) ||
    byName(a, b),
  name: byName,
}

/** With side columns, their work starts where a directory's does, which has a
 *  line under its title. */
const headingClass = 'lg:pb-[3.921875rem]'

/** As far above the cards as a directory's search field is. */
const partTitleClass =
  'mb-4 flex items-center justify-between gap-3 max-sm:flex-col-reverse max-sm:items-stretch sm:mb-5'

function PartTitle({
  id,
  count,
  controls,
  children,
}: {
  id: string
  count: number
  controls?: ReactNode
  children: string
}) {
  return (
    <div
      className={cn(
        partTitleClass,
        'prose not-first:mt-10 [&>h2]:m-0! [&>h2]:max-w-none!',
      )}
    >
      <ManualHeading id={id}>
        {children}
        <span className="ms-2 inline-block font-mono text-sm font-normal tracking-normal text-text-muted tabular-nums">
          {number(count)}
        </span>
      </ManualHeading>
      {controls}
    </div>
  )
}

const controlsClass = 'flex gap-2 sm:shrink-0'

export function MakerProfile({ maker }: { maker: Maker }) {
  const [sort, setSort] = useState<ProfileSort>(
    () => history.state?.makerSort ?? 'popular',
  )
  const themes = [...maker.themes].sort(ORDERS[sort])
  const plugins = [...maker.plugins].sort(ORDERS[sort])
  // Drawn after the page loads, so a section in the address is reached here.
  useEffect(() => {
    if (!location.hash || history.state?.scrollY) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  const controls = (
    <div className={controlsClass}>
      <DirectorySort
        value={sort}
        options={SORTS}
        onChange={(makerSort) => {
          setSort(makerSort)
          history.replaceState({ ...history.state, makerSort }, '')
        }}
      />
    </div>
  )
  return (
    <>
      <MakerSidebar maker={maker} />
      <article
        data-manual-content
        className={cn('manual-chapter', directoryColumnClass)}
      >
        <PageHeading
          title={t('Makers')}
          as="p"
          to="/makers/"
          className={headingClass}
        />
        <MakerHeader maker={maker} />
        <div>
          {plugins.length ? (
            <>
              <PartTitle
                id="plugins"
                count={plugins.length}
                controls={controls}
              >
                {t('Plugins')}
              </PartTitle>
              <ol aria-label={t('Plugins')} className={directoryGridClass}>
                {plugins.map((plugin) => (
                  <li key={plugin.path}>
                    <PluginTile plugin={plugin} profile />
                  </li>
                ))}
              </ol>
            </>
          ) : null}
          {themes.length ? (
            <>
              <PartTitle
                id="themes"
                count={themes.length}
                controls={plugins.length ? undefined : controls}
              >
                {t('Themes')}
              </PartTitle>
              <ol aria-label={t('Themes')} className={directoryGridClass}>
                {themes.map((theme) => (
                  <li key={theme.slug}>
                    <ThemeTile theme={theme} profile />
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </div>
        <div className="mt-8 lg:hidden">
          <AllMakers />
        </div>
      </article>
      <MakerFactsColumn maker={maker} />
    </>
  )
}

/** A maker's page, once it has loaded (lib/clean-routes.ts). */
export function MakerView() {
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'failed' }
    | { kind: 'ready'; maker: Maker }
  >({ kind: 'loading' })

  useEffect(() => {
    let live = true
    loadMaker(location.pathname.split('/')[2]).then(
      (maker) => {
        if (!live) return
        if (!maker) return setState({ kind: 'missing' })
        document.title = `${maker.name ?? maker.login} - ${t('Omarchy Makers')}`
        setState({ kind: 'ready', maker })
      },
      () => live && setState({ kind: 'failed' }),
    )
    return () => {
      live = false
    }
  }, [])

  useLayoutEffect(() => {
    if (state.kind !== 'loading') releaseHeight()
  }, [state.kind])

  if (state.kind === 'ready') return <MakerProfile maker={state.maker} />

  return (
    <>
      {state.kind === 'loading' ? <MakerSidebarSkeleton /> : null}
      <div data-manual-content className={directoryColumnClass}>
        <PageHeading
          title={t('Makers')}
          as="p"
          to="/makers/"
          className={headingClass}
        />
        {state.kind === 'loading' ? (
          <div aria-busy="true" aria-label={t('Loading the maker…')}>
            <MakerHeaderSkeleton />
            <div className={partTitleClass}>
              <Skeleton className="h-8 w-28" />
              <div className={controlsClass}>
                <Skeleton className="h-11 flex-1 sm:h-10 sm:w-51 sm:flex-none" />
              </div>
            </div>
            <div className={directoryGridClass}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="aspect-video w-full" />
              ))}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-text">
              {state.kind === 'missing'
                ? t('No themes or plugins by this maker')
                : t('The maker didn’t load')}
            </h1>
            <p className={`mx-auto mt-3 max-w-md ${TEXT}`}>
              {state.kind === 'missing'
                ? t(
                    'Their address may be mistyped, or nothing of theirs is listed yet.',
                  )
                : t('Check your connection, then reload the page.')}
            </p>
            <p className="mt-6 flex justify-center gap-6 font-mono text-[13px]">
              <a href="/makers/" className={detailLinkClass}>
                {t('All makers')}
              </a>
              <a href="/themes/" className={detailLinkClass}>
                {t('All themes')}
              </a>
              <a href="/plugins/" className={detailLinkClass}>
                {t('All plugins')}
              </a>
            </p>
          </div>
        )}
      </div>
      {state.kind === 'loading' ? <MakerFactsSkeleton /> : null}
    </>
  )
}
