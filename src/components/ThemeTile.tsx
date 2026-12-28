import { DirectoryTile } from '@/components/DirectoryTile'
import { MakerLink } from '@/components/MakerAvatar'
import { hueLabel, modeLabel } from '@/components/ThemesNav'
import { t } from '@/i18n/site'
import { previewUrl, themePath } from '@/lib/theme-directory'
import type { ThemeCard } from '@/lib/theme-directory'

/** "A Fireplace theme for Omarchy": says no more than the name does. */
const GENERIC =
  /^\W*(?:an?\s|the\s)?(?:[\w.&'-]+\s){0,3}theme\s(?:for|on)\somarchy(?:\slinux|\sos)?\W*$/i

/** What a theme says about itself, or else what's known of it: "Dark · Blue ·
 *  minimal". */
const about = (theme: ThemeCard) =>
  theme.description && !GENERIC.test(theme.description)
    ? theme.description
    : [
        modeLabel(theme.mode),
        hueLabel(theme.hue),
        ...theme.tags.filter((tag) => tag !== theme.hue).slice(0, 3),
      ].join(' · ')

/** A theme's card, its colors under its preview. */
export function ThemeTile({
  theme,
  profile = false,
}: {
  theme: ThemeCard
  /** Beside others by its maker. */
  profile?: boolean
}) {
  return (
    <DirectoryTile
      href={themePath(theme)}
      name={theme.name}
      stars={theme.stars}
      maker={
        profile ? null : theme.stock || !theme.author ? (
          <span className="truncate">{t('Ships with Omarchy')}</span>
        ) : (
          <MakerLink login={theme.author} />
        )
      }
      about={about(theme)}
      picture={
        <>
          <div
            className="aspect-video overflow-hidden bg-bg-deep"
            style={theme.ground ? { background: theme.ground } : undefined}
          >
            <img
              src={previewUrl(theme, 480)}
              alt=""
              width={480}
              height={270}
              loading="lazy"
              decoding="async"
              className="img-outlined size-full object-cover"
            />
          </div>
          <span aria-hidden="true" className="flex h-2">
            {theme.strip.map((color, i) => (
              <span key={i} className="flex-1" style={{ background: color }} />
            ))}
          </span>
        </>
      }
    />
  )
}
