import { DirectoryTile } from '@/components/DirectoryTile'
import { hueLabel, modeLabel } from '@/components/ThemesLayout'
import { MakerAvatar, makerLinkClass } from '@/components/makers/MakerAvatar'
import { t } from '@/i18n/site'
import { makerHref } from '@/lib/makers'
import { previewUrl, themePath } from '@/lib/theme-directory'
import type { ThemeCard } from '@/lib/theme-directory'

/** Who made a theme, with their GitHub picture, a link to their maker's
 *  page. The themes Omarchy ships say so instead. */
function Author({ theme }: { theme: ThemeCard }) {
  if (theme.stock || !theme.author)
    return <span className="truncate">{t('Ships with Omarchy')}</span>
  return (
    <a href={makerHref(theme.author)} className={makerLinkClass}>
      <MakerAvatar login={theme.author} size={16} />
      <span className="truncate">{theme.authorName ?? theme.author}</span>
    </a>
  )
}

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

/** A theme's card (DirectoryTile), its colors under its preview: accent,
 *  background, foreground, then the six terminal colors. */
export function ThemeTile({
  theme,
  showAuthor = true,
}: {
  theme: ThemeCard
  showAuthor?: boolean
}) {
  return (
    <DirectoryTile
      href={themePath(theme)}
      name={theme.name}
      stars={theme.stars}
      maker={showAuthor ? <Author theme={theme} /> : null}
      about={about(theme)}
      profile={!showAuthor}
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
