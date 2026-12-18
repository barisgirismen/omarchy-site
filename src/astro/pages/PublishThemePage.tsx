import type { ReactNode } from 'react'
import { t } from '@/i18n/site'
import { ManualHeading } from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import { ArrowUpRightIcon } from '@/components/icons'
import { REGISTRY_URL, SUBMIT_THEME_URL } from '@/lib/theme-directory'

/** The page's sections, for its "On this page" list. */
export function publishHeadings() {
  return [
    { id: 'make', text: t('Make a theme'), level: 2 as const },
    { id: 'preview', text: t('The preview screenshot'), level: 3 as const },
    { id: 'wallpapers', text: t('Wallpapers'), level: 3 as const },
    { id: 'splash', text: t('Boot and login colors'), level: 3 as const },
    { id: 'dropped', text: t('What Omarchy leaves out'), level: 3 as const },
    { id: 'submit', text: t('Submit'), level: 2 as const },
    { id: 'checks', text: t('What gets checked'), level: 2 as const },
    { id: 'install', text: t('Install, update and remove'), level: 2 as const },
  ]
}

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <span className="sr-only"> {t('(opens in a new tab)')}</span>
      <ArrowUpRightIcon className="ms-1 inline size-3.5 -translate-y-px align-middle text-text-muted rtl:-scale-x-100" />
    </a>
  )
}

/**
 * How to make a theme, get it listed and install it: the theme registry's
 * guide (themes.omarchy.org/guide), in the manual's style and the same
 * shape as Publish a plugin. The registry does the listing
 * (omacom/omarchy-theme-registry); every step links to it.
 */
export function PublishTheme({
  example,
}: {
  /** A listed theme's preview, shown as what a good one looks like. */
  example?: { src: string; name: string }
}) {
  return (
    <article className="manual-chapter">
      <PageHeading title={t('Themes')} as="p" to="/themes/" />
      <h1 className="text-3xl font-semibold tracking-tight text-text">
        {t('Publish a theme')}
      </h1>
      <div className="prose mt-6">
        <p>
          {t(
            'Themes are listed by the Omarchy theme registry, a public repository on GitHub that checks each one the way Omarchy installs it. This directory reads the registry’s catalog, so once your theme is listed there, it shows up here too.',
          )}
        </p>

        <ManualHeading id="make">{t('Make a theme')}</ManualHeading>
        <p>
          {t('A theme is a public GitHub repository with a')}{' '}
          <code>colors.toml</code> {t('palette, a')} <code>backgrounds/</code>{' '}
          {t('folder of wallpapers, and a')} <code>preview.png</code>{' '}
          {t(
            'screenshot at its root. Omarchy makes every app’s colors from the palette when the theme is applied.',
          )}{' '}
          <a href="/manual/making-your-own-theme/">
            {t('Making your own theme')}
          </a>{' '}
          {t('in the manual covers building one. Before you submit it:')}
        </p>
        <ul>
          <li>
            {t('Name the repository')} <code>{'omarchy-<name>-theme'}</code>.{' '}
            {t(
              'The part in the middle becomes the theme’s install name: lowercase letters, digits, and . _ + -. If another theme already has that name, yours gets your GitHub username added, like gruvbox-yourname.',
            )}
          </li>
          <li>
            {t('Set')} <code>mode = "light"</code> {t('or')}{' '}
            <code>mode = "dark"</code> {t('in')} <code>colors.toml</code>.{' '}
            {t('An empty')} <code>light.mode</code>{' '}
            {t('file at the root also marks a light theme.')}
          </li>
          <li>
            {t('Save a 16:9 screenshot of the theme in use as')}{' '}
            <code>preview.png</code>.
          </li>
          <li>{t('Keep each wallpaper to a few MB:')}</li>
        </ul>
        <pre>
          <code>
            {"magick in.png -strip -resize '3840>' -quality 82 out.webp"}
          </code>
        </pre>

        <ManualHeading id="preview" level={3}>
          {t('The preview screenshot')}
        </ManualHeading>
        <p>
          {t(
            'Omarchy’s theme switcher and this directory both show preview.png. Capture your whole screen with a few apps open, not just the wallpaper, so the palette shows.',
          )}
        </p>
        {example ? (
          <figure>
            <img
              src={example.src}
              alt={`${example.name}: ${t('btop, Neovim, a terminal and the Omarchy menu, with the top bar above them')}`}
              width={1200}
              height={675}
              loading="lazy"
              decoding="async"
              className="img-outlined aspect-video w-full object-cover"
            />
            <figcaption>
              {t(
                '{name}’s preview: btop, Neovim, a terminal and the Omarchy menu, so one screenshot shows the palette in several apps.',
              ).replace('{name}', example.name)}
            </figcaption>
          </figure>
        ) : null}

        <ManualHeading id="wallpapers" level={3}>
          {t('Wallpapers')}
        </ManualHeading>
        <p>
          {t('Wallpapers go directly in')} <code>backgrounds/</code>.{' '}
          {t(
            'They can be stills (jpg, png, webp and more) or videos (mp4, m4v, mov, webm, mkv, avi), though a video costs far more power than a still. A still can also have two videos with the same name, which the background picker never lists:',
          )}
        </p>
        <ul>
          <li>
            {t('An intro in')} <code>backgrounds/intros/</code>,{' '}
            {t(
              'played once when the theme or that background is chosen, and at login. Aim for five to seven seconds, ending on the still.',
            )}
          </li>
          <li>
            {t('A loop in')} <code>backgrounds/loops/</code>,{' '}
            {t(
              'played in the still’s place while plugged in. Its first and last frames should be the still, and it should run twenty seconds or less.',
            )}
          </li>
        </ul>
        <p>
          {t('For')} <code>backgrounds/road.webp</code>, {t('they are')}{' '}
          <code>backgrounds/intros/road.mp4</code> {t('and')}{' '}
          <code>backgrounds/loops/road.mp4</code>.
        </p>

        <ManualHeading id="splash" level={3}>
          {t('Boot and login colors')}
        </ManualHeading>
        <p>
          {t(
            'The boot splash, with its drive-unlock prompt, and the login screen take the theme’s background, foreground, accent and red. To give them their own, set',
          )}{' '}
          <code>splash_background</code>, <code>splash_foreground</code>,{' '}
          <code>splash_accent</code> {t('or')} <code>splash_error</code>{' '}
          {t('in')} <code>colors.toml</code>.
        </p>

        <ManualHeading id="dropped" level={3}>
          {t('What Omarchy leaves out')}
        </ManualHeading>
        <p>
          {t(
            'Installing a theme from a repository never runs its code, so Omarchy drops',
          )}{' '}
          <code>.lua</code> {t('files, terminal configs')} (
          <code>alacritty.toml</code>, <code>foot.ini</code>,{' '}
          <code>ghostty.conf</code>, <code>kitty.conf</code>),{' '}
          <code>vscode.json</code> {t('and symlinks.')}{' '}
          {t(
            'They’re made from colors.toml instead, so don’t build the theme around them. Themes no longer ship unlock images, and icons are picked separately under Appearance → Icons, so',
          )}{' '}
          <code>unlock.png</code>, <code>preview-unlock.png</code> {t('and')}{' '}
          <code>icons.theme</code> {t('go unused.')}
        </p>

        <ManualHeading id="submit">{t('Submit')}</ManualHeading>
        <p>
          {t(
            'Open the registry’s form with your repository’s address. That’s the whole submission.',
          )}
        </p>
        <p>
          <a
            className="button"
            href={SUBMIT_THEME_URL}
            target="_blank"
            rel="noreferrer"
          >
            {t('Submit a theme')}
            <span className="sr-only"> {t('(opens in a new tab)')}</span>
            <ArrowUpRightIcon className="rtl:-scale-x-100" />
          </a>
        </p>
        <ul>
          <li>
            {t(
              'A bot checks your repository the way Omarchy installs it and comments its report on your issue, usually within minutes.',
            )}
          </li>
          <li>
            {t(
              'If it passes, a pull request is opened for a maintainer to merge. Your theme is listed at the next catalog build, every six hours.',
            )}
          </li>
          <li>
            {t('If it needs changes, fix your repository and comment')}{' '}
            <code>/recheck</code>{' '}
            {t('on the issue. There’s no need to start over.')}
          </li>
        </ul>
        <p>
          {t(
            'Once listed, it follows your default branch: push a change and the listing updates at the next build. Updates never need a new submission.',
          )}
        </p>

        <ManualHeading id="checks">{t('What gets checked')}</ManualHeading>
        <p>
          <strong>{t('These keep a theme from being listed:')}</strong>
        </p>
        <ul>
          <li>
            {t(
              'The repository is missing, private, or over 400 MB, or the theme isn’t at its root.',
            )}
          </li>
          <li>{t('It has symlinks.')}</li>
          <li>
            {t(
              'There’s no palette, or it’s missing accent, background, foreground, red, yellow, green, cyan, blue or magenta.',
            )}
          </li>
          <li>
            {t('There’s no')} <code>preview.png</code>{' '}
            {t('at the root, or it’s narrower than 1,000 pixels.')}
          </li>
          <li>
            {t('There’s no wallpaper directly in')} <code>backgrounds/</code>.
          </li>
          <li>{t('An image is over 50 MB or 40 megapixels.')}</li>
          <li>
            {t('The repository’s name gives an install name Omarchy refuses.')}
          </li>
        </ul>
        <p>
          <strong>{t('These are only noted, and never hold it back:')}</strong>
        </p>
        <ul>
          <li>{t('Files Omarchy drops on install.')}</li>
          <li>{t('A mode that’s missing or declared two ways.')}</li>
          <li>
            {t(
              'Wallpapers that are oversized, in other folders, or oddly named.',
            )}
          </li>
          <li>{t('An intro or loop with no still of the same name.')}</li>
          <li>{t('A preview that isn’t 16:9.')}</li>
          <li>
            {t('No README, LICENSE, or')} <code>omarchy-theme</code>{' '}
            {t('topic on GitHub.')}
          </li>
          <li>{t('Scripts or binaries in the repository.')}</li>
        </ul>
        <p>
          {t(
            'A listed theme is checked again every six hours. If its repository goes missing, turns private or stops passing, it drops off at the next check and you get a GitHub notification saying what to fix. It comes back by itself once it passes again.',
          )}
        </p>

        <ManualHeading id="install">
          {t('Install, update and remove')}
        </ManualHeading>
        <p>
          {t(
            'Every theme’s page has its install command, with its repository’s address:',
          )}
        </p>
        <pre>
          <code>
            {'omarchy theme install https://github.com/<artist>/<repository>'}
          </code>
        </pre>
        <p>
          {t('Or open')} <kbd>Super</kbd> + <kbd>Space</kbd> →{' '}
          {t('Install → Style → Theme and paste the address.')}
        </p>
        <ul>
          <li>
            <strong>{t('Switch:')}</strong> <kbd>Super</kbd> + <kbd>Ctrl</kbd> +{' '}
            <kbd>T</kbd>{' '}
            {t('opens the theme switcher, or Appearance → Theme in the menu.')}
          </li>
          <li>
            <strong>{t('Update:')}</strong> <code>omarchy theme update</code>{' '}
            {t(
              'pulls the latest commit of each installed theme, or Update → Extra Themes in the menu.',
            )}
          </li>
          <li>
            <strong>{t('Remove:')}</strong>{' '}
            <code>{'omarchy theme remove <name>'}</code>
            {t(
              ', or Remove → Theme in the menu. Switch to another theme first if it’s the one in use.',
            )}
          </li>
        </ul>
        <p>
          {t('The details are in the')}{' '}
          <External href={REGISTRY_URL}>
            {t('theme registry’s README')}
          </External>
          .
        </p>
      </div>
    </article>
  )
}
