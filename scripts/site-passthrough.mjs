import { pluginPaths } from '../src/lib/plugin-catalogue.ts'
import { assetId } from './lib/asset-id.mjs'

/**
 * The files omarchy.org serves that the app does not render: the parts of
 * the omarchy-site checkout laid over the built folder by assemble-static,
 * and served straight from that checkout by the dev server. One list, so
 * what you see in development is what the build ships.
 */

/** Copied whole. Paths, not globs, so the list reads as an inventory. */
export const WHOLE = [
  'assets',
  'install',
  'install-dev',
  'install-rc',
  'upgrade-to-quattro',
  'upgrade-to-quattro-dev',
  'patch',
  '.well-known',
  'icon.svg',
  'CNAME',
  '.nojekyll',
  'plans',
  'screensaver',
  'discord',
]

/** Copy supporting assets, excluding index.html pages rendered by Astro. */
export const ASSETS_ONLY = ['news', 'manual', 'omakub', 'brand']

/** Static redirect pages for supported alternate URLs. */
export const REDIRECTS = {
  '/mac/setup/':
    'https://raw.githubusercontent.com/omarchy-mac/omarchy-mac/quattro/bin/omarchy-mac-setup',
  '/manual/toc/': '/manual/',
}

/** Whether a request path is one the checkout answers for. */
export function isPassthrough(pathname) {
  const rel = pathname.replace(/^\/+/, '')
  if (WHOLE.some((p) => rel === p || rel.startsWith(p + '/'))) return true
  return ASSETS_ONLY.some(
    (p) =>
      rel.startsWith(p + '/') &&
      !rel.endsWith('index.html') &&
      /\.[a-z0-9]+$/i.test(rel),
  )
}

/**
 * The same redirects in development and in the assembled static site. Every
 * plugin used to be at /plugins/<id>/, and still leads from there to its page
 * at /plugins/<owner>/<name>/.
 */
export function createRedirects(plugins) {
  const paths = pluginPaths(plugins)
  return {
    ...REDIRECTS,
    '/plugins/explore/': '/plugins/',
    '/plugins/develop/': '/plugins/publish/',
    ...Object.fromEntries(
      plugins
        .filter(({ id }) => !['publish', 'view'].includes(id))
        .map(({ id }) => [
          `/plugins/${assetId(id)}/`,
          `/plugins/${paths.get(id)}/`,
        ]),
    ),
  }
}
