import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  dividedClass,
  DetailFact,
  DetailFacts,
  ExternalLink,
  RepoLink,
  MetaLine,
  directoryColumnClass,
  directoryGridClass,
  detailLinkClass,
  shortDay,
  tagChipClass,
} from '@/components/DirectoryToolbar'
import { VerifiedIcon } from '@/components/icons'
import { InstallCommand } from '@/components/InstallCommand'
import {
  ManualHeading,
  OnThisPage,
  SideFact,
  SideFacts,
} from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import {
  InstallMark,
  PluginTile,
  STATS,
  VerifiedMark,
} from '@/components/plugins/PluginRow'
import {
  announceCollection,
  categoryLabel,
  listingHref,
  listingKey,
  SIDE_EXTRA_EVENT,
} from '@/components/plugins/PluginsNav'
import { PluginsPhoneNav } from '@/components/plugins/PluginsPhoneNav'
import {
  loadPluginRecord,
  loadSimilarPlugins,
} from '@/components/plugins/plugin-data'
import { Skeleton } from '@/components/ui/skeleton'
import { MakerAvatar, MakerLink } from '@/components/makers/MakerAvatar'
import { cn } from '@/lib/utils'
import { makerHref, ownerOf as repoOwner } from '@/lib/makers'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  BUILT_IN,
  MARKETPLACE_REPO,
  categorySlug,
  imageUrl,
  toEntry,
} from '@/lib/plugin-catalogue'
import type { PluginEntry, PluginRecord } from '@/lib/plugin-catalogue'
import type { PluginNav } from '@/astro/plugins-data'

const SECURITY_URL = `${MARKETPLACE_REPO}/blob/main/SECURITY.md`

const STATUS_LABELS: Record<string, string> = {
  'Manual setup': t('Manual setup'),
  'Compatibility failed': t('Compatibility failed'),
  'Status unknown': t('Status unknown'),
  'Installation unavailable': t('Installation unavailable'),
}

/** A section's heading, as a manual chapter renders it and spaces it. */
function Heading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="prose [&>h2]:mx-0! [&>h2]:max-w-none!">
      <ManualHeading id={id}>{children}</ManualHeading>
    </div>
  )
}

const TEXT = 'text-[15px] leading-relaxed text-pretty text-text-secondary'

/** The collection a plugin is listed in, as the left column keys it. */
export const collectionOf = (p: PluginRecord) =>
  p.builtIn ? BUILT_IN : categorySlug(p.category)

/**
 * A plugin's page: the middle column, and its sections in the right one,
 * as a manual chapter has them. In order: what it is, how to install it,
 * what it looks like, the facts, whether it's verified, its tags, plugins
 * like it, and the security notice. What it says about verifying and
 * trusting a plugin follows the marketplace, which stays the authority:
 * this page only reads its catalogue.
 */
export function PluginDetail({
  nav,
  plugin,
  similar,
}: {
  nav: PluginNav
  plugin: PluginRecord
  similar: Array<PluginEntry> | null
}) {
  const community = !plugin.builtIn
  const entry = toEntry(plugin)
  const image = imageUrl(plugin)
  const repo = plugin.repo?.replace(/\/+$/, '')
  // A built-in plugin's source is a folder in Omarchy's repository.
  const source = plugin.source ?? repo
  const collection = listingHref(collectionOf(plugin))
  const installHeading = plugin.builtIn ? t('Turn it on') : t('Install')
  const owner = ownerOf(plugin)
  // The byline leads to everything its maker has made here.
  const maker = plugin.builtIn ? null : repoOwner(plugin.repo)
  // The author's credit whole, where it names others too (co-makers, whose
  // work it's based on), less any email address in it: the maker is named
  // apart, by their username as everywhere.
  const credit =
    !plugin.builtIn &&
    /,| and | & |based on|contributors/i.test(plugin.author ?? '')
      ? plugin.author
          ?.replace(/\s*<[^<>]*@[^<>]*>/g, '')
          .replace(/\s*\S+@\S+\.\S+/g, '')
          .trim()
      : null
  const hasStats = Boolean(plugin.views || plugin.copies || plugin.hearts)
  // The right column lists the page's sections, then the details and the
  // counts themselves, so those two aren't among the sections it lists.
  const headings = [
    { id: 'install', text: installHeading, level: 2 as const },
    ...(plugin.tags?.length
      ? [{ id: 'tags', text: t('Tags'), level: 2 as const }]
      : []),
    ...(similar?.length
      ? [{ id: 'similar', text: t('Similar plugins'), level: 2 as const }]
      : []),
    ...(community
      ? [{ id: 'security', text: t('Security notice'), level: 2 as const }]
      : []),
  ]

  // The right column's details, also drawn in the left column on windows
  // too narrow for the right one.
  const sideFacts = (
    <>
      <SideFacts label={t('Details')}>
        <SideFact term={t('Version')} mono>
          {plugin.version ?? '–'}
        </SideFact>
        <ShortVerification plugin={plugin} repo={repo ?? ''} />
        <SideFact term={t('Availability')}>
          {shortAvailability(plugin)}
        </SideFact>
        <SideFact term={t('License')}>
          {plugin.license ?? t('Not specified')}
        </SideFact>
        <SideFact term={t('Maker')}>
          {maker ? (
            <MakerLink login={maker} name={maker} />
          ) : (
            (owner?.name ?? entry.author ?? '–')
          )}
        </SideFact>
        {credit ? <SideFact term={t('Credits')}>{credit}</SideFact> : null}
        <SideFact term={t('Category')}>
          <a href={collection} className={detailLinkClass}>
            {plugin.builtIn
              ? t('Built into Omarchy')
              : categoryLabel(plugin.category)}
          </a>
        </SideFact>
        {plugin.stars ? (
          <SideFact term={t('Stars')} mono>
            {number(plugin.stars)}
          </SideFact>
        ) : null}
        {plugin.updatedAt ? (
          <SideFact term={t('Last updated')}>
            {shortDay(plugin.updatedAt)}
          </SideFact>
        ) : null}
        {repo && source ? (
          <SideFact term={t('Source')}>
            <ExternalLink href={source}>{t('GitHub')}</ExternalLink>
          </SideFact>
        ) : null}
      </SideFacts>
      {hasStats ? (
        <SideFacts label={t('Statistics')}>
          {STATS.map(([key, label, Icon]) => (
            <SideFact
              key={key}
              mono
              term={
                <>
                  <Icon className="me-1.5 inline size-3.5 -translate-y-px align-middle" />
                  {label}
                </>
              }
            >
              {number(plugin[key] ?? 0)}
            </SideFact>
          ))}
          <p className="mt-2 pr-2 pl-3 text-[12px] leading-relaxed text-pretty text-text-muted">
            {t(
              'Anonymous counts from the marketplace’s own site: not downloads, installs or votes.',
            )}
          </p>
        </SideFacts>
      ) : null}
    </>
  )
  return (
    <>
      <div className={`${directoryColumnClass} plugin-page`}>
        <PluginsPhoneNav
          nav={nav}
          active={{ key: listingKey(collectionOf(plugin)), current: false }}
        />
        <PageHeading title={t('Plugins')} as="p" to="/plugins/" />
        <article>
          <h1 className="text-[32px] leading-tight font-semibold tracking-tight text-balance text-text">
            {plugin.name}
          </h1>
          <MetaLine className="mt-3 text-[12px]">
            <span>
              {t('by')}&nbsp;
              {maker ? (
                <a
                  href={makerHref(maker)}
                  className={cn(detailLinkClass, 'inline-flex items-center')}
                >
                  <MakerAvatar login={maker} size={16} className="me-1.5" />
                  {maker}
                </a>
              ) : (
                (entry.author ?? t('an unknown author'))
              )}
            </span>
            {entry.verified ? <VerifiedMark /> : null}
            {entry.installable ? <InstallMark /> : null}
          </MetaLine>
          {plugin.description ? (
            <p className={`mt-4 max-w-(--measure) ${TEXT}`}>
              {plugin.description}
            </p>
          ) : null}
          {source ? (
            <div>
              <RepoLink href={source} />
            </div>
          ) : null}

          {image ? (
            <img
              src={image}
              alt={`${plugin.name}: ${t('preview')}`}
              width={plugin.imageW ?? 1600}
              height={plugin.imageH ?? 900}
              decoding="async"
              className="img-outlined mt-5 h-auto max-h-[40.5rem] w-full bg-bg-deep object-contain"
            />
          ) : null}

          <Heading id="install">{installHeading}</Heading>
          <Install plugin={plugin} />

          {/* With side columns, these are in one of them instead. */}
          <div className="lg:hidden">
            <Heading id="details">{t('Details')}</Heading>
            <DetailFacts>
              <DetailFact term={t('Availability')}>
                {availability(plugin)}
              </DetailFact>
              <DetailFact term={t('Verification')}>
                <Verification plugin={plugin} repo={repo ?? ''} />
              </DetailFact>
              <DetailFact term={t('Version')} mono>
                {plugin.version ?? t('Not given')}
              </DetailFact>
              <DetailFact term={t('License')}>
                {plugin.license ?? t('Not specified')}
              </DetailFact>
              <DetailFact term={t('Maker')}>
                {maker ? (
                  <MakerLink login={maker} name={maker} />
                ) : (
                  (owner?.name ?? entry.author ?? t('Unknown'))
                )}
              </DetailFact>
              {credit ? (
                <DetailFact term={t('Credits')}>{credit}</DetailFact>
              ) : null}
              <DetailFact term={t('Category')}>
                <a href={collection} className={detailLinkClass}>
                  {plugin.builtIn
                    ? t('Built into Omarchy')
                    : categoryLabel(plugin.category)}
                </a>
              </DetailFact>
              {plugin.kind ? (
                <DetailFact term={t('Kind')}>{plugin.kind}</DetailFact>
              ) : null}
              {plugin.stars ? (
                <DetailFact term={t('Stars')} mono>
                  {number(plugin.stars)}
                </DetailFact>
              ) : null}
              {plugin.updatedAt ? (
                <DetailFact term={t('Last updated')}>
                  {shortDay(plugin.updatedAt)}
                </DetailFact>
              ) : null}
              {repo && source ? (
                <DetailFact term={t('Repository')}>
                  <ExternalLink href={source}>
                    {repo.replace(/^https:\/\/github\.com\//, '')}
                  </ExternalLink>
                </DetailFact>
              ) : null}
            </DetailFacts>

            {hasStats ? (
              <>
                <Heading id="statistics">{t('Statistics')}</Heading>
                <dl className="grid grid-cols-3 border-y border-border-subtle">
                  {(
                    [
                      [t('Views'), plugin.views],
                      [t('Copies'), plugin.copies],
                      [t('Hearts'), plugin.hearts],
                    ] as const
                  ).map(([term, value]) => (
                    <div
                      key={term}
                      className="flex flex-col gap-1 border-border-subtle py-3 not-first:border-s not-first:ps-4"
                    >
                      <dt className="font-mono text-[12px] text-text-muted">
                        {term}
                      </dt>
                      <dd className="font-mono text-[15px] text-text tabular-nums">
                        {number(value ?? 0)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-[13px] leading-relaxed text-pretty text-text-muted">
                  {t(
                    'The marketplace’s anonymous counts of views of the plugin’s page, copies of its command and hearts, on its own site: not downloads, installs or votes.',
                  )}
                </p>
              </>
            ) : null}
          </div>

          {plugin.tags?.length ? (
            <>
              <Heading id="tags">{t('Tags')}</Heading>
              <ul className="flex flex-wrap gap-2">
                {plugin.tags.map((tag) => (
                  <li key={tag}>
                    <a
                      href={`${collection}&tag=${encodeURIComponent(tag)}`}
                      className={tagChipClass}
                    >
                      {tag}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {similar?.length ? (
            <section aria-labelledby="similar">
              <Heading id="similar">{t('Similar plugins')}</Heading>
              <ul className={directoryGridClass}>
                {similar.map((p) => (
                  <li key={p.id}>
                    <PluginTile plugin={p} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {community ? (
            <section aria-labelledby="security">
              <Heading id="security">{t('Security notice')}</Heading>
              {/* Read like the rest of the page: the heading is the warning,
                  and the point that matters most leads, in the text color. */}
              <p className={TEXT}>
                <span className="text-text">
                  {t('Plugins run as you, unsandboxed.')}
                </span>{' '}
                {t(
                  'The marketplace’s checks are not a security audit, and the install command fetches the repository as it is now, not the verified commit, so read the source before you install.',
                )}{' '}
                <ExternalLink href={SECURITY_URL}>
                  {t('The marketplace’s security policy')}
                </ExternalLink>
              </p>
            </section>
          ) : null}
        </article>
      </div>
      <OnThisPage headings={headings}>{sideFacts}</OnThisPage>
      <IntoNarrowColumn>{sideFacts}</IntoNarrowColumn>
    </>
  )
}

/** Whether it installs with one command, in a word or two, for the right
 *  column. */
function shortAvailability(plugin: PluginRecord) {
  if (plugin.builtIn) return t('Built in')
  if (plugin.command) return t('One command')
  return (plugin.status && STATUS_LABELS[plugin.status]) ?? t('Manual setup')
}

/** Verification, short, for the right column, a fact to a line: whether
 *  it's verified, at which commit, and, when it's had pushes since,
 *  that the latest isn't. The page below xl says it in full
 *  (Verification). */
function ShortVerification({
  plugin,
  repo,
}: {
  plugin: PluginRecord
  repo: string
}) {
  const status = (value: ReactNode) => (
    <SideFact term={t('Verification')}>{value}</SideFact>
  )
  if (plugin.builtIn) return status(t('Ships with Omarchy'))
  if (plugin.suite || !plugin.listingCommit || !plugin.snapshotVerified)
    return status(t('Not verified'))
  return (
    <>
      {status(
        <span className="inline-flex items-center gap-1 text-brand">
          <VerifiedIcon className="size-3.5 shrink-0" />
          {t('Verified')}
        </span>,
      )}
      <SideFact term={t('Verified commit')} mono>
        <ExternalLink href={`${repo}/commit/${plugin.listingCommit}`}>
          {plugin.listingCommit.slice(0, 7)}
        </ExternalLink>
      </SideFact>
      {plugin.updateUnverified ? (
        <SideFact term={t('Latest commit')}>{t('Not verified')}</SideFact>
      ) : null}
    </>
  )
}

/** Who owns it: the author, linked to the GitHub account that holds its
 *  repository. */
function ownerOf(plugin: PluginRecord) {
  const login = /^https:\/\/github\.com\/([\w.-]+)/.exec(plugin.repo ?? '')?.[1]
  if (!login) return null
  return {
    name: plugin.builtIn ? 'Omarchy' : login,
    href: `https://github.com/${login}`,
  }
}

/** Whether it installs with one command, in the marketplace's words where
 *  it has them. */
function availability(plugin: PluginRecord) {
  if (plugin.builtIn) return t('Built into Omarchy')
  if (plugin.command) return t('Available, with one command')
  return (
    (plugin.status && STATUS_LABELS[plugin.status]) ??
    t('No one-command install')
  )
}

/** The command that installs it, with a copy button, or why there's none. */
function Install({ plugin }: { plugin: PluginRecord }) {
  if (plugin.command)
    return (
      <>
        <InstallCommand command={plugin.command} />
        <p className="mt-3 text-[14px] leading-relaxed text-pretty text-text-secondary">
          {plugin.builtIn
            ? t(
                'It comes with Omarchy, so there’s nothing to download: the command turns it on.',
              )
            : (plugin.note ??
              t(
                'Omarchy clones the repository, checks the plugin on your machine, and only then installs and turns it on.',
              ))}
        </p>
      </>
    )
  return (
    <div className="border border-border-subtle px-5 py-4">
      <p className="font-mono text-[12px] text-text">
        {(plugin.status && STATUS_LABELS[plugin.status]) ??
          t('No one-command install')}
      </p>
      <p className="mt-2 text-[14px] leading-relaxed text-pretty text-text-secondary">
        {plugin.note || t('See the repository for how to install it by hand.')}
      </p>
    </div>
  )
}

/** What the marketplace has verified, in one sentence, and at which commit. */
function Verification({
  plugin,
  repo,
}: {
  plugin: PluginRecord
  repo: string
}) {
  if (plugin.builtIn)
    return (
      <>
        {t(
          'It’s part of Omarchy and ships with it, so the marketplace doesn’t verify it on its own.',
        )}
      </>
    )
  if (plugin.suite)
    return (
      <>
        {t(
          'Not verified: suites, which bring their own installer, are outside the marketplace’s verification.',
        )}
      </>
    )
  if (!plugin.listingCommit) return <>{t('Not verified.')}</>
  const commit = (
    <ExternalLink href={`${repo}/commit/${plugin.listingCommit}`}>
      <code className="font-mono text-[13px]">
        {plugin.listingCommit.slice(0, 7)}
      </code>
    </ExternalLink>
  )
  if (plugin.snapshotVerified)
    return plugin.updateUnverified ? (
      <>
        {t('Verified at commit')} {commit}
        {t(
          '; what’s been pushed since then hasn’t been, and that’s what the install command fetches.',
        )}
      </>
    ) : (
      <>
        {t('Verified at commit')} {commit}
        {t(', the commit it’s listed at.')}
      </>
    )
  return (
    <>
      {t('Not verified. The marketplace listed it at commit')} {commit}
      {t(
        ' after checking it works with Omarchy, but hasn’t verified that commit.',
      )}
    </>
  )
}

/**
 * The page for a plugin without one of its own in the build, at its own
 * address all the same, /plugins/<owner>/<name>/: the site loads this
 * frame there (src/lib/clean-routes.ts, src/pages/404.astro), which reads
 * the plugin's shard of the catalogue and renders its page here. The
 * build renders the frame, with the plugin's place held, so the page
 * around it is up before the plugin arrives.
 */
export function PluginDetailView({ nav }: { nav: PluginNav }) {
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'failed' }
    | {
        kind: 'ready'
        plugin: PluginRecord
        similar: Array<PluginEntry> | null
      }
  >({ kind: 'loading' })

  useEffect(() => {
    let live = true
    const at = /^\/plugins\/([^/]+)\/([^/]+)\/?$/.exec(location.pathname)
    const path = at
      ? `${decodeURIComponent(at[1])}/${decodeURIComponent(at[2])}`.toLowerCase()
      : ''
    loadPluginRecord(path).then(
      (plugin) => {
        if (!live) return
        if (!plugin) return setState({ kind: 'missing' })
        document.title = `${plugin.name} - ${t('Omarchy Plugins')}`
        announceCollection(listingKey(collectionOf(plugin)))
        setState({ kind: 'ready', plugin, similar: null })
        // Plugins like it come after, worked out with the site's build.
        loadSimilarPlugins(path).then(
          (similar) => live && setState({ kind: 'ready', plugin, similar }),
          () => {},
        )
      },
      () => live && setState({ kind: 'failed' }),
    )
    return () => {
      live = false
    }
  }, [])

  if (state.kind === 'ready')
    return (
      <PluginDetail nav={nav} plugin={state.plugin} similar={state.similar} />
    )

  return (
    <>
      <div className={directoryColumnClass}>
        <PluginsPhoneNav nav={nav} active={null} />
        <PageHeading title={t('Plugins')} as="p" to="/plugins/" />
        {state.kind === 'loading' ? (
          <div aria-busy="true" aria-label={t('Loading the plugin…')}>
            <Skeleton className="h-9 w-1/2" />
            <Skeleton className="mt-4 h-4 w-1/3" />
            <Skeleton className="mt-5 h-4 w-full" />
            <Skeleton className="mt-12 h-6 w-24" />
            <Skeleton className="mt-4 h-12 w-full" />
          </div>
        ) : (
          <div className="py-8 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-text">
              {state.kind === 'missing'
                ? t('This plugin isn’t in the directory')
                : t('The plugin didn’t load')}
            </h1>
            <p className={`mx-auto mt-3 max-w-md ${TEXT}`}>
              {state.kind === 'missing'
                ? t(
                    'Its address may be mistyped, or the marketplace may have taken it down. Search the directory for it instead.',
                  )
                : t('Check your connection, then reload the page.')}
            </p>
            <a
              href="/plugins/"
              className={`mt-6 inline-flex font-mono text-[13px] ${detailLinkClass}`}
            >
              {t('All plugins')}
            </a>
          </div>
        )}
      </div>
    </>
  )
}

/** Its children in the left column's place for a right column's details,
 *  on windows too narrow for that column (PluginsNav's data-side-extra):
 *  the column is the frame's, kept across pages, so the page puts them in,
 *  once the column has hydrated. */
function IntoNarrowColumn({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<Element | null>(null)
  useEffect(() => {
    const find = () =>
      setSlot(document.querySelector('[data-side-extra][data-ready]'))
    find()
    window.addEventListener(SIDE_EXTRA_EVENT, find)
    return () => window.removeEventListener(SIDE_EXTRA_EVENT, find)
  }, [])
  return slot
    ? createPortal(
        <div className={cn(dividedClass, 'pb-3')}>{children}</div>,
        slot,
      )
    : null
}
