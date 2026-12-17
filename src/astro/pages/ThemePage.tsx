import type { ReactNode } from 'react'
import { t } from '@/i18n/site'
import { date, number } from '@/i18n/format'
import { SideFact, SideFacts } from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import { ThemeTile } from '@/components/ThemeTile'
import { hueLabel, modeLabel } from '@/components/ThemesLayout'
import { HUE_SWATCHES, directoryHref, previewUrl } from '@/lib/theme-directory'
import type { ThemeCard, ThemeDetails } from '@/lib/theme-directory'
import type { ThemePageData } from '@/astro/themes-data'

/** The sections of a theme's page, for its "On this page" list. */
export function themeHeadings({ theme, details, similar }: ThemePageData) {
  const sections: [string, string, boolean][] = [
    ['install', t('Install'), true],
    ['preview', t('Preview'), true],
    ['palette', t('Palette'), true],
    ['wallpapers', t('Wallpapers'), Boolean(details.wallpapers)],
    // Details are in the right column itself (ThemeSideFacts), so the
    // column doesn't list them as a section.
    ['tags', t('Tags'), theme.tags.length > 0],
    ['similar', t('Similar themes'), similar.length > 0],
  ]
  return sections
    .filter(([, , shown]) => shown)
    .map(([id, text]) => ({ id, text, level: 2 as const }))
}

export const textLink =
  'text-text underline decoration-border-strong underline-offset-[3px] transition-[text-decoration-color] duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** A section's title, set and linked like a manual chapter's. */
export function SectionTitle({
  id,
  children,
}: {
  id: string
  children: string
}) {
  return (
    <div className="prose">
      <h2 id={id} className="mb-5!">
        <a className="manual__heading-link" href={`#${id}`}>
          {children}
          <span className="manual__hash" aria-hidden="true">
            #
          </span>
        </a>
      </h2>
    </div>
  )
}

/** The page's title, who made the theme, and what it says about itself. */
export function ThemeIntro({
  theme,
  release,
}: {
  theme: ThemeCard
  release: string
}) {
  return (
    <header>
      <PageHeading title={t('Themes')} as="p" to="/themes/" />
      <h1 className="text-3xl font-semibold tracking-tight text-text">
        {theme.name}
      </h1>
      <p className="mt-3 text-[13px] text-text-secondary">
        {theme.stock || !theme.author ? (
          <>
            {t('Ships with Omarchy')} {release}
          </>
        ) : (
          <>
            {t('by')}{' '}
            <a
              href={directoryHref({ author: theme.author })}
              className={textLink}
            >
              {theme.author}
            </a>
          </>
        )}
      </p>
      {theme.description ? (
        <p className="mt-5 text-[15px] leading-[1.65] text-text-secondary">
          {theme.description}
        </p>
      ) : null}
    </header>
  )
}

/** What the command does, under it. */
export function InstallNote({ theme }: { theme: ThemeCard }) {
  return (
    <p className="mt-3 text-[13px] leading-relaxed text-text-muted">
      {theme.stock
        ? t(
            'It’s already on every Omarchy computer. Run this, or pick it from the menu under Style → Theme.',
          )
        : t(
            'Run it in a terminal to install the theme and switch to it. Or paste the repository’s address into the menu under Install → Style → Theme.',
          )}
    </p>
  )
}

/** The theme on a desktop, as large as the column. */
export function ThemePreview({ theme }: { theme: ThemeCard }) {
  return (
    <div
      className="aspect-video bg-bg-deep"
      style={theme.ground ? { background: theme.ground } : undefined}
    >
      <img
        src={previewUrl(theme, 1200)}
        alt={`${theme.name}: ${t('an Omarchy desktop in this theme')}`}
        width={1200}
        height={675}
        fetchPriority="high"
        decoding="async"
        className="img-outlined size-full object-cover"
      />
    </div>
  )
}

export function PaletteNote() {
  return (
    <p className="-mt-2 mb-5 text-[13px] text-text-muted">
      {t('From the theme’s colors.toml. Pick a color to copy it.')}
    </p>
  )
}

const day = (iso: string | null) =>
  iso
    ? date('longDate', new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso))
    : null

/** The theme's facts, as a two-column list. */
export function ThemeFacts({
  theme,
  details,
}: {
  theme: ThemeCard
  details: ThemeDetails
}) {
  const repoName = theme.stock
    ? 'omacom/omarchy'
    : new URL(details.repo).pathname
        .split('/')
        .filter(Boolean)
        .slice(0, 2)
        .join('/')
  const updated = day(details.updated)
  const rows: [string, ReactNode][] = [
    [
      t('Mode'),
      <a
        key="mode"
        href={directoryHref({ mode: theme.mode })}
        className={textLink}
      >
        {modeLabel(theme.mode)}
      </a>,
    ],
    [
      t('Color'),
      <a
        key="hue"
        href={directoryHref({ hue: [theme.hue] })}
        className={`${textLink} inline-flex items-center gap-2`}
      >
        <span
          aria-hidden="true"
          className="img-outlined size-2.5"
          style={{ background: HUE_SWATCHES[theme.hue] }}
        />
        {hueLabel(theme.hue)}
      </a>,
    ],
    [t('License'), details.license ?? t('Not specified')],
  ]
  if (!theme.stock) rows.push([t('GitHub stars'), number(theme.stars)])
  if (updated) rows.push([t('Last updated'), updated])
  rows.push([
    t('Repository'),
    <a key="repo" href={details.repo} className={textLink}>
      {repoName}
    </a>,
  ])
  return (
    <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] border-t border-border-subtle text-[13px] leading-relaxed">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="border-b border-border-subtle py-2.5 pr-4 text-text-muted">
            {label}
          </dt>
          <dd className="min-w-0 border-b border-border-subtle py-2.5 break-words text-text">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The theme's details in the right column, under its sections, on a wide
 * screen: who made it, its mode and color, and where it comes from. The
 * page's own Details section (ThemeFacts) is there below xl instead.
 */
export function ThemeSideFacts({
  theme,
  details,
}: {
  theme: ThemeCard
  details: ThemeDetails
}) {
  const updated = day(details.updated)
  const wallpapers = details.wallpapers
    ? details.wallpapers.images.length + details.wallpapers.videos.length
    : 0
  return (
    <SideFacts label={t('Details')}>
      <SideFact term={t('Author')}>
        {theme.stock ? (
          'Omarchy'
        ) : theme.author ? (
          <a
            href={directoryHref({ author: theme.author })}
            className={textLink}
          >
            {theme.author}
          </a>
        ) : (
          '–'
        )}
      </SideFact>
      <SideFact term={t('Mode')}>
        <a href={directoryHref({ mode: theme.mode })} className={textLink}>
          {modeLabel(theme.mode)}
        </a>
      </SideFact>
      <SideFact term={t('Color')}>
        <a
          href={directoryHref({ hue: [theme.hue] })}
          className={`${textLink} inline-flex items-center gap-1.5`}
        >
          <span
            aria-hidden="true"
            className="img-outlined size-2.5"
            style={{ background: HUE_SWATCHES[theme.hue] }}
          />
          {hueLabel(theme.hue)}
        </a>
      </SideFact>
      {theme.stock ? null : (
        <SideFact term={t('Stars')} mono>
          {number(theme.stars)}
        </SideFact>
      )}
      {wallpapers ? (
        <SideFact term={t('Wallpapers')} mono>
          {number(wallpapers)}
        </SideFact>
      ) : null}
      <SideFact term={t('License')}>
        {details.license ?? t('Not specified')}
      </SideFact>
      {updated ? <SideFact term={t('Last updated')}>{updated}</SideFact> : null}
      <SideFact term={t('Source')}>
        <a
          href={details.repo}
          target="_blank"
          rel="noreferrer"
          className={textLink}
        >
          {t('GitHub')}
          <span className="sr-only"> {t('(opens in a new tab)')}</span>
        </a>
      </SideFact>
    </SideFacts>
  )
}

/** The theme's tags, each a link to the directory showing them. */
export function ThemeTags({ tags }: { tags: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <li key={tag}>
          <a
            href={directoryHref({ tag: [tag] })}
            className="inline-flex min-h-9 items-center border border-border-strong px-3 font-mono text-[13px] text-text-secondary transition-colors duration-150 ease-out hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {tag}
          </a>
        </li>
      ))}
    </ul>
  )
}

export function ThemeGrid({ themes }: { themes: ThemeCard[] }) {
  return (
    <ul className="grid gap-x-5 gap-y-10 sm:grid-cols-2">
      {themes.map((theme) => (
        <li key={theme.slug}>
          <ThemeTile theme={theme} />
        </li>
      ))}
    </ul>
  )
}
