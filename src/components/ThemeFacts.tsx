import {
  DetailFact,
  DetailFacts,
  ExternalLink,
  SideFact,
  SideFacts,
  detailLinkClass,
  shortDay,
} from '@/components/Detail'
import { hueLabel, modeLabel } from '@/components/ThemesNav'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { HUE_SWATCHES, directoryHref } from '@/lib/theme-directory'
import type { ThemeCard, ThemeDetails } from '@/lib/theme-directory'

/** A theme's details: in a side column, or without one on the page. */
export function ThemeFacts({
  theme,
  details,
  side = false,
}: {
  theme: ThemeCard
  details: ThemeDetails
  side?: boolean
}) {
  const Fact = side ? SideFact : DetailFact
  const { wallpapers, updated, license, repo } = details
  const facts = (
    <>
      <Fact term={t('Mode')}>
        <a
          href={directoryHref({ mode: theme.mode })}
          className={detailLinkClass}
        >
          {modeLabel(theme.mode)}
        </a>
      </Fact>
      <Fact term={t('Color')}>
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
      </Fact>
      {theme.stock ? null : (
        <Fact term={t('Stars')} mono>
          {number(theme.stars)}
        </Fact>
      )}
      {wallpapers ? (
        <Fact term={t('Wallpapers')} mono>
          {number(wallpapers.images.length + wallpapers.videos.length)}
        </Fact>
      ) : null}
      <Fact term={t('License')}>{license ?? t('Not specified')}</Fact>
      {updated ? (
        <Fact term={t('Last updated')}>{shortDay(updated)}</Fact>
      ) : null}
      <Fact term={side ? t('Source') : t('Repository')}>
        <ExternalLink href={repo}>
          {side
            ? t('GitHub')
            : new URL(repo).pathname.split('/').slice(1, 3).join('/')}
        </ExternalLink>
      </Fact>
    </>
  )
  return side ? (
    <SideFacts label={t('Details')}>{facts}</SideFacts>
  ) : (
    <DetailFacts>{facts}</DetailFacts>
  )
}
