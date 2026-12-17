import type { ReactNode } from 'react'
import { t } from '@/i18n/site'
import { PageHeading } from '@/components/PageHeading'
import { ArrowUpRightIcon } from '@/components/icons'
import { SectionTitle, textLink } from '@/astro/pages/ThemePage'
import { REGISTRY_URL, SUBMIT_THEME_URL } from '@/lib/theme-directory'

/** The page's sections, for its "On this page" list. */
export function publishHeadings() {
  return [
    { id: 'make-it', text: t('Make it'), level: 2 as const },
    { id: 'requirements', text: t('Requirements'), level: 2 as const },
    { id: 'submit', text: t('Submit'), level: 2 as const },
    { id: 'after', text: t('After you submit'), level: 2 as const },
  ]
}

function Checklist({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col border-t border-border-subtle">
      {items.map((item, i) => (
        <li
          key={i}
          className="flex gap-3 border-b border-border-subtle py-2.5 text-[13px] leading-relaxed text-text-secondary"
        >
          <span aria-hidden="true" className="text-text-muted">
            ▪
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

const code = (text: string) => (
  <code className="bg-surface-2 px-1 py-px font-mono text-[0.92em] text-text">
    {text}
  </code>
)

/**
 * How a theme gets into the directory, in four steps. The registry does
 * the listing (omacom/omarchy-theme-registry); this page only points the
 * way, and the manual teaches the making.
 */
export function PublishTheme() {
  return (
    <article className="manual-chapter">
      <PageHeading title={t('Themes')} as="p" to="/themes/" />
      <h1 className="text-3xl font-semibold tracking-tight text-text">
        {t('Publish a theme')}
      </h1>
      <p className="mt-6 text-[15px] leading-[1.65] text-text-secondary">
        {t(
          'Themes are listed by the Omarchy theme registry. Submit yours there, and once it passes its checks it shows up here.',
        )}
      </p>

      <SectionTitle id="make-it">{t('Make it')}</SectionTitle>
      <p className="text-[15px] leading-[1.65] text-text-secondary">
        {t(
          'A theme is a public GitHub repository with a colors.toml, a backgrounds folder and a 16:9 preview.png at its root.',
        )}{' '}
        <a href="/manual/making-your-own-theme/" className={textLink}>
          {t('Making your own theme')}
        </a>{' '}
        {t('in the manual covers the rest.')}
      </p>

      <SectionTitle id="requirements">{t('Requirements')}</SectionTitle>
      <p className="mb-4 text-[13px] text-text-muted">
        {t('The registry won’t list a theme without these:')}
      </p>
      <Checklist
        items={[
          t('A public repository, with the theme at its root.'),
          <>
            {t('A palette:')} {code('colors.toml')}{' '}
            {t('with its required colors, or an older')}{' '}
            {code('alacritty.toml')}.
          </>,
          <>
            {code('preview.png')}{' '}
            {t('at the root, at least 1,000 pixels wide.')}
          </>,
          t(
            'No symlinks, no image over 50 MB or 40 megapixels, and a repository under 400 MB.',
          ),
          <>
            {t('A name Omarchy accepts: the repository’s, less')}{' '}
            {code('omarchy-')} {t('and')} {code('-theme')}.
          </>,
        ]}
      />
      <p className="mt-6 mb-4 text-[13px] text-text-muted">
        {t('Worth doing too, though they don’t hold it back:')}
      </p>
      <Checklist
        items={[
          <>
            {t('Say whether it’s light or dark:')} {code('mode = "dark"')}{' '}
            {t('in')} {code('colors.toml')}.
          </>,
          t(
            'Keep the wallpapers light. Large ones make the theme slow to install.',
          ),
          t('Add a README and a LICENSE.'),
          <>
            {t('Give the repository a one-line description, the')}{' '}
            {code('omarchy-theme')}{' '}
            {t('topic, and topics that describe it: they become its tags.')}
          </>,
        ]}
      />

      <SectionTitle id="submit">{t('Submit')}</SectionTitle>
      <p className="text-[15px] leading-[1.65] text-text-secondary">
        {t(
          'Open the registry’s form with your repository’s address. Its checks start as soon as the issue is open.',
        )}
      </p>
      <a
        href={SUBMIT_THEME_URL}
        className="mt-5 inline-flex min-h-10 items-center gap-2 bg-brand-fill px-4 font-mono text-[13px] text-brand-ink transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96]"
      >
        {t('Submit a theme')}
        <ArrowUpRightIcon className="size-4" aria-hidden="true" />
      </a>

      <SectionTitle id="after">{t('After you submit')}</SectionTitle>
      <Checklist
        items={[
          t(
            'Within a few minutes, a bot comments on your issue with what its checks found.',
          ),
          t(
            'If it passed, a pull request is opened for you and a maintainer merges it. Your theme is listed at the registry’s next build, every six hours, and here soon after.',
          ),
          <>
            {t('If it needs changes, fix them in your repository and comment')}{' '}
            {code('/recheck')} {t('on the issue.')}
          </>,
          t(
            'Once listed, it follows your default branch: push a change and the listing updates on the next build. If a change breaks it, it drops off until it’s fixed, and the bot tells you.',
          ),
        ]}
      />
      <p className="mt-6 text-[13px] text-text-muted">
        {t('The details are in the')}{' '}
        <a href={REGISTRY_URL} className={textLink}>
          {t('theme registry’s README')}
        </a>
        .
      </p>
    </article>
  )
}
