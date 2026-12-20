import { useEffect, useState } from 'react'
import { ArrowUpRightIcon, GithubIcon } from '@/components/icons'
import { ManualHeading, OnThisPage } from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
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
import { avatarUrl, githubUrl, makerKey, makerLoginAt } from '@/lib/makers'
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

function PartTitle({
  id,
  count,
  children,
}: {
  id: string
  count: number
  children: string
}) {
  return (
    <div className="prose mt-7 mb-4 border-b border-border-subtle pb-2 [&>h2]:m-0! [&>h2]:max-w-none!">
      <ManualHeading id={id}>
        {children}
        <span className="ms-2 inline-block font-mono text-sm font-normal tracking-normal text-text-muted tabular-nums">
          {number(count)}
        </span>
      </ManualHeading>
    </div>
  )
}

const profileHeaderClass =
  'flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'
const identityClass = 'flex min-w-0 items-center gap-3.5 sm:gap-5'
const profileGridClass = cn(
  directoryGridClass,
  'max-sm:grid-cols-2 max-sm:gap-3',
)
const controlsClass = 'flex gap-2 sm:shrink-0'
const avatarClass = 'size-14 shrink-0 sm:size-20'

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
  const headings = [
    maker.themes.length
      ? { id: 'themes', text: t('Themes'), level: 2 as const }
      : null,
    maker.plugins.length
      ? { id: 'plugins', text: t('Plugins'), level: 2 as const }
      : null,
  ].filter((heading) => heading !== null)
  return (
    <>
      <div className={directoryColumnClass}>
        <article className="manual-chapter">
          <header>
            <PageHeading title={t('Makers')} as="p" to="/makers/" />
            <div className={profileHeaderClass}>
              <div className={identityClass}>
                <img
                  src={avatarUrl(maker.login, 160)}
                  alt=""
                  width={80}
                  height={80}
                  decoding="async"
                  className={cn(
                    avatarClass,
                    'img-outlined bg-surface-2 object-cover',
                  )}
                />
                <div className="min-w-0">
                  <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere text-text sm:text-3xl">
                    {maker.name ?? maker.login}
                  </h1>
                  <p className="mt-1 text-[13px] text-text-secondary sm:mt-2">
                    <a
                      href={githubUrl(maker.login)}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        detailLinkClass,
                        'inline-flex max-w-full items-center wrap-anywhere',
                      )}
                    >
                      <GithubIcon className="me-1.5 size-4 shrink-0" />
                      {maker.name ? `@${maker.login}` : maker.login}
                      <span className="sr-only">
                        {' '}
                        {t('on GitHub (opens in a new tab)')}
                      </span>
                    </a>
                    <ArrowUpRightIcon className="ms-1 inline size-3.5 -translate-y-px align-middle text-text-muted rtl:-scale-x-100" />
                  </p>
                </div>
              </div>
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
            </div>
          </header>

          {maker.themes.length ? (
            <>
              <PartTitle id="themes" count={themes.length}>
                {t('Themes')}
              </PartTitle>
              {view === 'grid' ? (
                <ol aria-label={t('Themes')} className={profileGridClass}>
                  {themes.map((theme) => (
                    <li key={theme.slug}>
                      <ThemeTile theme={theme} showAuthor={false} />
                    </li>
                  ))}
                </ol>
              ) : (
                <ol
                  aria-label={t('Themes')}
                  className="divide-y divide-border-subtle"
                >
                  {themes.map((theme) => (
                    <li key={theme.slug}>
                      <ThemeRow theme={theme} showAuthor={false} />
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}

          {maker.plugins.length ? (
            <>
              <PartTitle id="plugins" count={plugins.length}>
                {t('Plugins')}
              </PartTitle>
              {view === 'grid' ? (
                <ol aria-label={t('Plugins')} className={profileGridClass}>
                  {plugins.map((plugin) => (
                    <li key={plugin.id}>
                      <PluginTile plugin={plugin} profile={maker} />
                    </li>
                  ))}
                </ol>
              ) : (
                <ol
                  aria-label={t('Plugins')}
                  className="divide-y divide-border-subtle"
                >
                  {plugins.map((plugin) => (
                    <li key={plugin.id}>
                      <PluginRow plugin={plugin} profile={maker} />
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}
        </article>
      </div>
      <OnThisPage headings={headings} />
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
      <div className={directoryColumnClass}>
        <PageHeading title={t('Makers')} as="p" to="/makers/" />
        {state.kind === 'loading' ? (
          <div aria-busy="true" aria-label={t('Loading the maker…')}>
            <div className={profileHeaderClass}>
              <div className={identityClass}>
                <Skeleton className={avatarClass} />
                <div className="w-40 max-w-full">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="mt-2 h-4 w-2/3" />
                </div>
              </div>
              <div className={controlsClass}>
                <Skeleton className="h-11 flex-1 sm:h-10 sm:w-51 sm:flex-none" />
                <Skeleton className="h-11 w-22 sm:h-10 sm:w-20" />
              </div>
            </div>
            <Skeleton className="mt-7 mb-4 h-10 w-24" />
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
