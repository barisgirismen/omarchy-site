import type { ReactNode } from 'react'
import { ArrowUpRightIcon } from '@/components/icons'
import {
  centerClass,
  ManualHeading,
  OnThisPage,
} from '@/components/ManualLayout'
import { PageHeading } from '@/components/PageHeading'
import { SUBMIT_URL, VERIFY_URL } from '@/components/plugins/PluginsNav'
import { PluginsPhoneNav } from '@/components/plugins/PluginsPhoneNav'
import { t } from '@/i18n/site'
import { MARKETPLACE_REPO } from '@/lib/plugin-catalogue'
import type { PluginNav } from '@/astro/plugins-data'

const MARKETPLACE_SITE = 'https://plugins.omarchy.org'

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
 * How a plugin gets into the directory: build it, meet the requirements,
 * check it, submit it to the plugin marketplace, keep it verified. A short guide in the manual's style; the
 * marketplace's own guides, forms and policies stay where they are, and
 * every step links to them.
 */
export function PublishPage({ nav }: { nav: PluginNav }) {
  const headings = [
    { id: 'build', text: t('Build'), level: 2 as const },
    { id: 'requirements', text: t('Requirements'), level: 2 as const },
    { id: 'check', text: t('Check compatibility'), level: 2 as const },
    { id: 'submit', text: t('Submit'), level: 2 as const },
    { id: 'verify', text: t('Verify or update a listing'), level: 2 as const },
    { id: 'listed', text: t('How listings stay listed'), level: 2 as const },
  ]
  return (
    <>
      <div className={`${centerClass} plugin-page`}>
        <PluginsPhoneNav nav={nav} active={{ key: 'publish', current: true }} />
        <PageHeading title={t('Plugins')} as="p" to="/plugins/" />
        <h1 className="text-3xl font-semibold tracking-tight text-text">
          {t('Publish a plugin')}
        </h1>
        <div className="prose mt-6">
          <p>
            {t(
              'Plugins are submitted to the Omarchy plugin marketplace, a public repository on GitHub that checks each one and publishes its catalogue. This directory reads that catalogue every six hours, so once the marketplace lists your plugin, it shows up here too.',
            )}
          </p>

          <ManualHeading id="build">{t('Build')}</ManualHeading>
          <p>
            {t(
              'A plugin is a folder of QML that runs inside Omarchy’s shell. The manual’s chapter on',
            )}{' '}
            <a href="/manual/shell-plugins/">{t('shell plugins')}</a>{' '}
            {t(
              'explains how plugins work and how to write one. The quickest start is a copy of the built-in plugin closest to yours:',
            )}
          </p>
          <pre>
            <code>omarchy plugin clone omarchy.clock --edit</code>
          </pre>
          <p>
            {t(
              'Give it a lowercase id that is yours alone, like io.github.yourname.plugin-name; ids starting with omarchy. are Omarchy’s.',
            )}
          </p>

          <ManualHeading id="requirements">{t('Requirements')}</ManualHeading>
          <p>
            {t('One plugin to a public GitHub repository, with at its root:')}
          </p>
          <ul>
            <li>
              {t(
                'manifest.json, with the plugin’s id, name, version, kinds and entry points, and the author and description the directory shows',
              )}
            </li>
            <li>
              {t(
                'a README that says how to install, use and remove it, and what it depends on',
              )}
            </li>
            <li>{t('a LICENSE file')}</li>
            <li>
              {t(
                'a preview image: preview.png, .jpg, .webp, .avif or .gif, from which the marketplace makes the pictures the directory shows',
              )}
            </li>
          </ul>
          <p>
            {t(
              'When you submit it, you pick one category for it and one to three tags.',
            )}
          </p>

          <ManualHeading id="check">{t('Check compatibility')}</ManualHeading>
          <p>{t('Run Omarchy’s own check on the plugin’s folder:')}</p>
          <pre>
            <code>omarchy plugin validate "$PLUGIN_DIR"</code>
          </pre>
          <p>
            {t('Or give the marketplace’s')}{' '}
            <External href={`${MARKETPLACE_SITE}/publish.html#check-plugin`}>
              {t('compatibility checker')}
            </External>{' '}
            {t(
              'the repository’s address: it checks it in your browser against Omarchy 4.5 and 4.6 and newer.',
            )}
          </p>

          <ManualHeading id="submit">{t('Submit')}</ManualHeading>
          <p>
            {t(
              'Open a submission with the marketplace’s form. It checks the exact commit you submit, for compatibility and against its',
            )}{' '}
            <External
              href={`${MARKETPLACE_REPO}/blob/main/SECURITY.md#automated-security-baseline`}
            >
              {t('security baseline')}
            </External>
            {t(', and a maintainer then approves the listing.')}
          </p>
          <p>
            <a
              className="button"
              href={SUBMIT_URL}
              target="_blank"
              rel="noreferrer"
            >
              {t('Submit a plugin')}
              <span className="sr-only"> {t('(opens in a new tab)')}</span>
              <ArrowUpRightIcon className="rtl:-scale-x-100" />
            </a>
          </p>

          <ManualHeading id="verify">
            {t('Verify or update a listing')}
          </ManualHeading>
          <p>
            {t(
              'A listing is verified at one commit, the one that was checked. Anything pushed after it shows as unverified until it goes through the',
            )}{' '}
            <External href={VERIFY_URL}>{t('verification form')}</External>
            {t(', which verifies the listed commit or publishes a newer one.')}
          </p>

          <ManualHeading id="listed">
            {t('How listings stay listed')}
          </ManualHeading>
          <p>
            {t(
              'The marketplace judges a listing by its health, never its stars, and a plugin that works stays listed.',
            )}
          </p>
          <ul>
            <li>
              {t(
                'A repository that is deleted, made private or archived, or breaks the security policy, is delisted at once.',
              )}
            </li>
            <li>
              {t(
                'A plugin that fails the compatibility check is delisted after 30 days without a commit, or 90 if it was never verified.',
              )}
            </li>
            <li>
              {t(
                'A plugin with confirmed Omarchy 4.5 and 4.6 errors is delisted after 90 days without a commit.',
              )}
            </li>
            <li>
              {t(
                'A renamed or moved repository is followed to its new address instead.',
              )}
            </li>
          </ul>
          <p>
            {t(
              'A delisted plugin’s id is retired: brought up to date later, it is submitted again under a new one. To report a security problem with a plugin, use the marketplace’s',
            )}{' '}
            <External href={`${MARKETPLACE_REPO}/security/advisories/new`}>
              {t('private report form')}
            </External>
            .
          </p>
        </div>
      </div>
      <OnThisPage headings={headings} />
    </>
  )
}
