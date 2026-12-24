import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { ManualHeading } from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import {
  AllMakers,
  MakerHeader,
  MakerHeaderSkeleton,
  MakerSidebar,
  MakerSidebarSkeleton,
} from '@/components/makers/MakerSidebar'
import {
  DirectorySort,
  DirectoryViewToggle,
  detailLinkClass,
  directoryColumnClass,
  directoryGridClass,
  rememberView,
  rememberedView,
} from '@/components/DirectoryToolbar'
import type { DirectoryView } from '@/components/DirectoryToolbar'
import { ThemeRow, ThemeTile } from '@/components/ThemeTile'
import { PluginRow, PluginTile } from '@/components/plugins/PluginRow'
import { Skeleton } from '@/components/ui/skeleton'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { makerKey, makerLoginAt } from '@/lib/makers'
import type { Maker } from '@/lib/makers'
import { shardOf } from '@/lib/plugin-catalogue'
import { cn } from '@/lib/utils'

const TEXT = 'text-[15px] leading-relaxed text-pretty text-text-secondary'

/** The shards already fetched this visit, so moving between makers never
 *  loads one twice. A failed load is forgotten, so the next try fetches. */
const shards = new Map<string, Promise<Record<string, Maker>>>()

async function loadMaker(login: string): Promise<Maker | null> {
  const key = makerKey(login)
  const shard = shardOf(key)
  let load = shards.get(shard)
  if (!load) {
    load = fetch(`/data/makers/${shard}.json`).then((res) => {
      if (!res.ok) throw new Error(`/data/makers/${shard}.json: ${res.status}`)
      return res.json() as Promise<Record<string, Maker>>
    })
    shards.set(shard, load)
    load.catch(() => shards.delete(shard))
  }
  return (await load)[key] ?? null
}

/** A maker's page sorts their themes and plugins the way the directories
 *  sort theirs. A theme has no update date of its own, so Recently updated
 *  puts its themes newest first. */
type ProfileSort = 'popular' | 'newest' | 'updated' | 'name'
const PROFILE_SORTS: Array<ProfileSort> = [
  'popular',
  'newest',
  'updated',
  'name',
]
const profileSortLabel = (sort: ProfileSort) =>
  ({
    popular: t('Popular'),
    newest: t('Newest'),
    updated: t('Recently updated'),
    name: t('Name'),
  })[sort]
type ThemeOrder = (
  a: Maker['themes'][number],
  b: Maker['themes'][number],
) => number
type PluginOrder = (
  a: Maker['plugins'][number],
  b: Maker['plugins'][number],
) => number
const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
const later = (a: string | null | undefined, b: string | null | undefined) =>
  (b ?? '').localeCompare(a ?? '')
const THEME_ORDERS: Record<ProfileSort, ThemeOrder> = {
  popular: (a, b) => b.stars - a.stars || byName(a, b),
  newest: (a, b) => later(a.added, b.added) || byName(a, b),
  updated: (a, b) => later(a.added, b.added) || byName(a, b),
  name: byName,
}
const PLUGIN_ORDERS: Record<ProfileSort, PluginOrder> = {
  popular: (a, b) => b.hearts - a.hearts || b.stars - a.stars || byName(a, b),
  newest: (a, b) => later(a.addedAt, b.addedAt) || byName(a, b),
  updated: (a, b) =>
    later(a.updatedAt ?? a.addedAt, b.updatedAt ?? b.addedAt) || byName(a, b),
  name: byName,
}

/** A section's heading, with how many it holds. The first one also has the
 *  controls, which order and lay out both. */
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
    <div className="prose mb-4 flex items-center justify-between gap-3 border-b border-border-subtle pb-2 not-first:mt-10 max-sm:flex-col-reverse max-sm:items-stretch [&>h2]:m-0! [&>h2]:max-w-none!">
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

const profileGridClass = cn(
  directoryGridClass,
  'max-sm:grid-cols-2 max-sm:gap-3',
)
const controlsClass = 'flex gap-2 sm:shrink-0'

export function MakerProfile({ maker }: { maker: Maker }) {
  // List or grid, as on the directories, and kept across visits.
  const [view, setView] = useState<DirectoryView>(() =>
    rememberedView('makers', 'grid'),
  )
  const [sort, setSort] = useState<ProfileSort>('popular')
  const themes = [...maker.themes].sort(THEME_ORDERS[sort])
  const plugins = [...maker.plugins].sort(PLUGIN_ORDERS[sort])
  const pickView = (next: DirectoryView) => {
    setView(next)
    rememberView('makers', next)
  }
  // Drawn after the page loads, so a #themes or #plugins in the address
  // (from /themes/<login>/ or /plugins/<login>/) is scrolled to here.
  useEffect(() => {
    if (!location.hash) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  const controls = (
    <div className={controlsClass}>
      <DirectorySort
        value={sort}
        options={PROFILE_SORTS.map((value) => ({
          value,
          label: profileSortLabel(value),
        }))}
        onChange={setSort}
      />
      <DirectoryViewToggle value={view} onChange={pickView} />
    </div>
  )
  const listClass =
    view === 'grid' ? profileGridClass : 'divide-y divide-border-subtle'
  return (
    <>
      <MakerSidebar maker={maker} />
      <article className={cn('manual-chapter', directoryColumnClass)}>
        <PageHeading title={t('Makers')} as="p" to="/makers/" />
        <MakerHeader maker={maker} />
        <div>
          {themes.length ? (
            <>
              <PartTitle id="themes" count={themes.length} controls={controls}>
                {t('Themes')}
              </PartTitle>
              <ol aria-label={t('Themes')} className={listClass}>
                {themes.map((theme) => (
                  <li key={theme.slug}>
                    {view === 'grid' ? (
                      <ThemeTile theme={theme} showAuthor={false} />
                    ) : (
                      <ThemeRow theme={theme} showAuthor={false} />
                    )}
                  </li>
                ))}
              </ol>
            </>
          ) : null}
          {plugins.length ? (
            <>
              <PartTitle
                id="plugins"
                count={plugins.length}
                controls={themes.length ? undefined : controls}
              >
                {t('Plugins')}
              </PartTitle>
              <ol aria-label={t('Plugins')} className={listClass}>
                {plugins.map((plugin) => (
                  <li key={plugin.id}>
                    {view === 'grid' ? (
                      <PluginTile plugin={plugin} profile={maker} />
                    ) : (
                      <PluginRow plugin={plugin} profile={maker} />
                    )}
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
    </>
  )
}

/** The maker frame's page (src/pages/makers/view.astro): the maker at the
 *  address, read once it's in the browser; till then the loading page. */
export function MakerViewFrame() {
  const [login, setLogin] = useState<string | null>(null)
  useEffect(() => setLogin(makerLoginAt(location.pathname)), [])
  return <MakerView login={login} />
}

/** /makers/<login>/: the maker's page, once their shard loads. */
export function MakerView({ login }: { login: string | null }) {
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'failed' }
    | { kind: 'ready'; maker: Maker }
  >({ kind: 'loading' })

  useEffect(() => {
    if (!login) return
    let live = true
    loadMaker(login).then(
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
  }, [login])

  if (state.kind === 'ready') return <MakerProfile maker={state.maker} />

  return (
    <>
      {state.kind === 'loading' ? <MakerSidebarSkeleton /> : null}
      <div className={directoryColumnClass}>
        <PageHeading title={t('Makers')} as="p" to="/makers/" />
        {state.kind === 'loading' ? (
          <div aria-busy="true" aria-label={t('Loading the maker…')}>
            <MakerHeaderSkeleton />
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-border-subtle pb-2 max-sm:flex-col-reverse max-sm:items-stretch">
              <Skeleton className="h-8 w-28" />
              <div className={controlsClass}>
                <Skeleton className="h-11 flex-1 sm:h-10 sm:w-51 sm:flex-none" />
                <Skeleton className="h-11 w-22 sm:h-10 sm:w-20" />
              </div>
            </div>
            <div className={profileGridClass}>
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
    </>
  )
}
