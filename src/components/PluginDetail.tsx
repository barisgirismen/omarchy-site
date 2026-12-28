import { useEffect, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  DetailFact,
  DetailFacts,
  DetailHeading,
  DetailIntro,
  ExternalLink,
  SideFact,
  SideFacts,
  detailLinkClass,
  shortDay,
  tagChipClass,
} from '@/components/Detail'
import {
  directoryColumnClass,
  directoryGridClass,
} from '@/components/DirectoryToolbar'
import { InstallCommand } from '@/components/InstallCommand'
import { OnThisPage } from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import { PluginMarks, PluginTile } from '@/components/PluginTile'
import {
  PluginsNav,
  PluginsPhoneNav,
  categoryLabel,
  listingHref,
} from '@/components/PluginsNav'
import { CopyIcon, EyeIcon, HeartIcon, VerifiedIcon } from '@/components/icons'
import { MoreFrom, moreFromLabel } from '@/components/makers/MoreFrom'
import { Skeleton } from '@/components/ui/skeleton'
import { loadPluginPage } from '@/astro/directory-client'
import type { PluginPage } from '@/astro/makers-data'
import type { PluginCounts } from '@/astro/plugins-data'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { releaseHeight } from '@/lib/clean-routes'
import {
  BUILT_IN,
  MARKETPLACE_REPO,
  categorySlug,
  imageUrl,
  ownerOf,
  toEntry,
} from '@/lib/plugin-catalogue'
import type { PluginRecord } from '@/lib/plugin-catalogue'
import { useImageFailed } from '@/lib/use-image-failed'

const STATUS_LABELS: Record<string, string> = {
  'Manual setup': t('Manual setup'),
  'Compatibility failed': t('Compatibility failed'),
  'Status unknown': t('Status unknown'),
  'Installation unavailable': t('Installation unavailable'),
}

const STATS = [
  ['views', t('Views'), EyeIcon],
  ['copies', t('Copies'), CopyIcon],
  ['hearts', t('Hearts'), HeartIcon],
] as const

const TEXT = 'text-[15px] leading-relaxed text-text-secondary'

/** A plugin's page. What it says about verifying and trusting one follows the
 *  marketplace. */
export function PluginDetail({
  counts,
  plugin,
  more,
  similar,
}: PluginPage & { counts: PluginCounts }) {
  const entry = toEntry(plugin)
  const { builtIn, tags = [], author } = plugin
  const image = imageUrl(plugin)
  const [imageFailed, picture] = useImageFailed(image)
  const repo = plugin.repo?.replace(/\/+$/, '') ?? ''
  // A built-in plugin's source is a folder in Omarchy's repository.
  const source = plugin.source ?? repo
  const collection = builtIn ? BUILT_IN : categorySlug(plugin.category)
  const installHeading = builtIn ? t('Turn it on') : t('Install')
  // The byline whole where it names others too: co-makers, or whose work it's
  // based on.
  const credit =
    !builtIn && /,| and | & |based on|contributors/i.test(author ?? '')
      ? author
      : null
  const hasStats = Boolean(plugin.views || plugin.copies || plugin.hearts)
  const headings = [
    ['install', installHeading],
    tags.length && ['tags', t('Tags')],
    more && ['more', moreFromLabel(more.login)],
    similar.length && ['similar', t('Similar plugins')],
    !builtIn && ['security', t('Security notice')],
  ]
    .filter((heading) => !!heading)
    .map(([id, text]) => ({ id, text, level: 2 as const }))

  const nav = { counts, active: collection, within: true }
  const category = (
    <a href={listingHref(collection)} className={detailLinkClass}>
      {builtIn ? t('Built into Omarchy') : categoryLabel(plugin.category)}
    </a>
  )
  const facts = (side: boolean) => {
    const Fact = side ? SideFact : DetailFact
    return (
      <>
        <Fact term={t('License')}>{plugin.license ?? t('Not specified')}</Fact>
        {credit ? <Fact term={t('Credits')}>{credit}</Fact> : null}
        <Fact term={t('Category')}>{category}</Fact>
        {plugin.kind && !side ? (
          <Fact term={t('Kind')}>{t(plugin.kind)}</Fact>
        ) : null}
        {plugin.stars ? (
          <Fact term={t('Stars')} mono>
            {number(plugin.stars)}
          </Fact>
        ) : null}
        {plugin.updatedAt ? (
          <Fact term={t('Last updated')}>{shortDay(plugin.updatedAt)}</Fact>
        ) : null}
        {repo && source ? (
          <Fact term={side ? t('Source') : t('Repository')}>
            <ExternalLink href={source}>
              {side
                ? t('GitHub')
                : repo.replace(/^https:\/\/github\.com\//, '')}
            </ExternalLink>
          </Fact>
        ) : null}
      </>
    )
  }
  const sideFacts = (
    <>
      <SideFacts label={t('Details')}>
        <SideFact term={t('Version')} mono>
          {plugin.version ?? '–'}
        </SideFact>
        <ShortVerification plugin={plugin} repo={repo} />
        <SideFact term={t('Availability')}>
          {builtIn
            ? t('Built in')
            : plugin.command
              ? t('One command')
              : (STATUS_LABELS[plugin.status ?? ''] ?? t('Manual setup'))}
        </SideFact>
        {facts(true)}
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
          <p className="mt-2 ps-3 pe-2 [[data-manual-toc]_&]:ps-2 text-[12px] leading-relaxed text-pretty text-text-muted">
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
      <PluginsNav {...nav}>{sideFacts}</PluginsNav>
      <div data-manual-content className={directoryColumnClass}>
        <PluginsPhoneNav {...nav} />
        <PageHeading title={t('Plugins')} as="p" to="/plugins/" />
        <article className="manual-chapter">
          <DetailIntro
            title={plugin.name}
            maker={builtIn ? null : ownerOf(plugin.repo)}
            credit={entry.author ?? t('Unknown')}
            marks={
              entry.verified || entry.installable ? (
                <PluginMarks plugin={entry} iconClass="size-6" />
              ) : null
            }
            description={plugin.description}
            repo={source}
          />

          {image && !imageFailed ? (
            <img
              {...picture}
              src={image}
              alt={`${plugin.name}: ${t('preview')}`}
              width={plugin.imageW ?? 1600}
              height={plugin.imageH ?? 900}
              decoding="async"
              className="img-outlined mt-5 h-auto max-h-[40.5rem] w-full bg-bg-deep object-contain"
            />
          ) : null}

          <DetailHeading id="install">{installHeading}</DetailHeading>
          <Install plugin={plugin} />

          <div className="lg:hidden">
            <DetailHeading id="details">{t('Details')}</DetailHeading>
            <DetailFacts>
              <DetailFact term={t('Availability')}>
                {availability(plugin)}
              </DetailFact>
              <DetailFact term={t('Verification')}>
                <Verification plugin={plugin} repo={repo} />
              </DetailFact>
              <DetailFact term={t('Version')} mono>
                {plugin.version ?? t('Not given')}
              </DetailFact>
              {facts(false)}
            </DetailFacts>

            {hasStats ? (
              <>
                <DetailHeading id="statistics">{t('Statistics')}</DetailHeading>
                <dl className="grid grid-cols-3 border-y border-border-subtle">
                  {STATS.map(([key, label]) => (
                    <div
                      key={key}
                      className="flex flex-col gap-1 border-border-subtle py-3 not-first:border-s not-first:ps-4"
                    >
                      <dt className="font-mono text-[12px] text-text-muted">
                        {label}
                      </dt>
                      <dd className="font-mono text-[15px] text-text tabular-nums">
                        {number(plugin[key] ?? 0)}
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

          {tags.length ? (
            <>
              <DetailHeading id="tags">{t('Tags')}</DetailHeading>
              <ul className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <li key={tag}>
                    <a
                      href={`${listingHref(collection)}&tag=${encodeURIComponent(tag)}`}
                      className={tagChipClass}
                    >
                      {tag}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {more ? <MoreFrom more={more} /> : null}

          {similar.length ? (
            <section aria-labelledby="similar">
              <DetailHeading id="similar">{t('Similar plugins')}</DetailHeading>
              <ul className={directoryGridClass}>
                {similar.map((other) => (
                  <li key={other.path}>
                    <PluginTile plugin={other} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {builtIn ? null : (
            <section aria-labelledby="security">
              <DetailHeading id="security">
                {t('Security notice')}
              </DetailHeading>
              <p className={TEXT}>
                <span className="text-text">
                  {t('Plugins run as you, unsandboxed.')}
                </span>{' '}
                {t(
                  'The marketplace’s checks are not a security audit, and the install command fetches the repository as it is now, not the verified commit, so read the source before you install.',
                )}{' '}
                <ExternalLink
                  href={`${MARKETPLACE_REPO}/blob/main/SECURITY.md`}
                >
                  {t('The marketplace’s security policy')}
                </ExternalLink>
              </p>
            </section>
          )}
        </article>
      </div>
      <OnThisPage headings={headings}>
        <div className="mt-8">{sideFacts}</div>
      </OnThisPage>
    </>
  )
}

/** Verification in short, for the side columns. */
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

function availability(plugin: PluginRecord) {
  if (plugin.builtIn) return t('Built into Omarchy')
  if (plugin.command) return t('Available, with one command')
  return (
    (plugin.status && STATUS_LABELS[plugin.status]) ??
    t('No one-command install')
  )
}

function Install({ plugin }: { plugin: PluginRecord }) {
  if (plugin.command)
    return (
      <>
        <InstallCommand command={plugin.command} />
        <p className="mt-3 text-[14px] leading-relaxed text-text-secondary">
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
        {STATUS_LABELS[plugin.status ?? ''] ?? t('No one-command install')}
      </p>
      <p className="mt-2 text-[14px] leading-relaxed text-text-secondary">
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

/** The page for a plugin the build made none for (lib/clean-routes.ts). */
export function PluginView({ counts }: { counts: PluginCounts }) {
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'missing' }
    | { kind: 'failed' }
    | { kind: 'ready'; page: PluginPage }
  >({ kind: 'loading' })

  useEffect(() => {
    let live = true
    const path = location.pathname.split('/').slice(2, 4).join('/')
    loadPluginPage(path.toLowerCase()).then(
      (page) => {
        if (!live) return
        if (!page) return setState({ kind: 'missing' })
        document.title = `${page.plugin.name} - ${t('Omarchy Plugins')}`
        setState({ kind: 'ready', page })
      },
      () => live && setState({ kind: 'failed' }),
    )
    return () => {
      live = false
    }
  }, [])

  useLayoutEffect(() => {
    if (state.kind === 'loading') return
    releaseHeight()
    // The section in the address came with the plugin. Back and a reload have
    // already put the reader where they were.
    if (location.hash && !history.state?.scrollY)
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ behavior: 'instant' })
  }, [state.kind])

  if (state.kind === 'ready')
    return <PluginDetail counts={counts} {...state.page} />

  return (
    <>
      <PluginsNav counts={counts} />
      <div data-manual-content className={directoryColumnClass}>
        <PluginsPhoneNav counts={counts} />
        <PageHeading title={t('Plugins')} as="p" to="/plugins/" />
        {state.kind === 'loading' ? (
          <div aria-busy="true" aria-label={t('Loading the plugin…')}>
            <div className="flex justify-between gap-6">
              <Skeleton className="h-10 w-1/2" />
              <Skeleton className="h-10 w-32 max-sm:hidden" />
            </div>
            <Skeleton className="mt-3 h-10 w-44" />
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
