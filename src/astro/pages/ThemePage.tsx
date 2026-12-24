import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import {
  DetailFact,
  DetailFacts,
  ExternalLink,
  MetaLine,
  RepoLink,
  detailLinkClass,
  directoryGridClass,
  shortDay,
  tagChipClass,
} from '@/components/DirectoryToolbar'
import { ManualHeading, SideFact, SideFacts } from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import { MakerAvatar, MakerLink } from '@/components/makers/MakerAvatar'
import { cn } from '@/lib/utils'
import { makerHref } from '@/lib/makers'
import { ThemeTile } from '@/components/ThemeTile'
import { hueLabel, modeLabel } from '@/components/ThemesLayout'
import { HUE_SWATCHES, directoryHref, previewUrl } from '@/lib/theme-directory'
import type { ThemeCard, ThemeDetails } from '@/lib/theme-directory'
import type { ThemePageData } from '@/astro/themes-data'

/** The sections of a theme's page, for its "On this page" list. */
export function themeHeadings({ theme, details, similar }: ThemePageData) {
  const sections: [string, string, boolean][] = [
    ['preview', t('Preview'), true],
    ['install', t('Install'), true],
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

/** A section's title, as a manual chapter renders it and spaces it: the
 *  plugin pages' heading too. */
export function SectionTitle({
  id,
  children,
}: {
  id: string
  children: string
}) {
  return (
    <div className="prose">
      <ManualHeading id={id}>{children}</ManualHeading>
    </div>
  )
}

/** The page's title, who made the theme, and what it says about itself. */
export function ThemeIntro({
  theme,
  release,
  repo,
}: {
  theme: ThemeCard
  release: string
  /** Where its files are on GitHub. */
  repo: string
}) {
  return (
    <header>
      <PageHeading title={t('Themes')} as="p" to="/themes/" />
      <h1 className="text-[32px] leading-tight font-semibold tracking-tight text-balance text-text">
        {theme.name}
      </h1>
      <MetaLine className="mt-3 text-[12px]">
        {theme.stock || !theme.author ? (
          <span>
            {t('Ships with Omarchy')} {release}
          </span>
        ) : (
          <span>
            {t('by')}&nbsp;
            <a
              href={makerHref(theme.author)}
              className={cn(detailLinkClass, 'inline-flex items-center')}
            >
              <MakerAvatar login={theme.author} size={16} className="me-1.5" />
              {theme.authorName ?? theme.author}
            </a>
          </span>
        )}
      </MetaLine>
      {theme.description &&
      theme.description
        .trim()
        .replace(/[.!]+$/, '')
        .toLowerCase() !== `welcome to ${theme.name.toLowerCase()}` ? (
        <p className="mt-4 max-w-(--measure) text-[15px] leading-relaxed text-pretty text-text-secondary">
          {theme.description}
        </p>
      ) : null}
      <div>
        <RepoLink href={repo} />
      </div>
    </header>
  )
}

/** What the command does, under it. */
export function InstallNote({ theme }: { theme: ThemeCard }) {
  return (
    <p className="mt-3 max-w-(--measure) text-[14px] leading-relaxed text-pretty text-text-secondary">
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
      id="preview"
      aria-label={t('Preview')}
      role="region"
      className="mt-5 aspect-video scroll-mt-[calc(var(--nav-h)+1rem)] bg-bg-deep"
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
    <p className="mb-4 text-[13px] text-text-muted">
      {t('From the theme’s colors.toml. Pick a color to copy it.')}
    </p>
  )
}

const day = (iso: string | null) => (iso ? shortDay(iso) : null)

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
  return (
    <DetailFacts>
      <DetailFact term={t('Maker')}>
        {theme.stock ? (
          'Omarchy'
        ) : theme.author ? (
          <MakerLink
            login={theme.author}
            name={theme.authorName ?? theme.author}
          />
        ) : (
          '–'
        )}
      </DetailFact>
      <DetailFact term={t('Mode')}>
        <a
          href={directoryHref({ mode: theme.mode })}
          className={detailLinkClass}
        >
          {modeLabel(theme.mode)}
        </a>
      </DetailFact>
      <DetailFact term={t('Color')}>
        <a
          href={directoryHref({ hue: [theme.hue] })}
          className={`${detailLinkClass} inline-flex items-center gap-2`}
        >
          <span
            aria-hidden="true"
            className="img-outlined size-2.5"
            style={{ background: HUE_SWATCHES[theme.hue] }}
          />
          {hueLabel(theme.hue)}
        </a>
      </DetailFact>
      <DetailFact term={t('License')}>
        {details.license ?? t('Not specified')}
      </DetailFact>
      {theme.stock ? null : (
        <DetailFact term={t('Stars')} mono>
          {number(theme.stars)}
        </DetailFact>
      )}
      {updated ? (
        <DetailFact term={t('Last updated')}>{updated}</DetailFact>
      ) : null}
      <DetailFact term={t('Repository')}>
        <ExternalLink href={details.repo}>{repoName}</ExternalLink>
      </DetailFact>
    </DetailFacts>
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
      <SideFact term={t('Maker')}>
        {theme.stock ? (
          'Omarchy'
        ) : theme.author ? (
          <MakerLink
            login={theme.author}
            name={theme.authorName ?? theme.author}
          />
        ) : (
          '–'
        )}
      </SideFact>
      <SideFact term={t('Mode')}>
        <a
          href={directoryHref({ mode: theme.mode })}
          className={detailLinkClass}
        >
          {modeLabel(theme.mode)}
        </a>
      </SideFact>
      <SideFact term={t('Color')}>
        <a
          href={directoryHref({ hue: [theme.hue] })}
          className={`${detailLinkClass} inline-flex items-center gap-1.5`}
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
        <ExternalLink href={details.repo}>{t('GitHub')}</ExternalLink>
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
          <a href={directoryHref({ tag: [tag] })} className={tagChipClass}>
            {tag}
          </a>
        </li>
      ))}
    </ul>
  )
}

export function ThemeGrid({ themes }: { themes: ThemeCard[] }) {
  return (
    <ul className={directoryGridClass}>
      {themes.map((theme) => (
        <li key={theme.slug}>
          <ThemeTile theme={theme} />
        </li>
      ))}
    </ul>
  )
}
