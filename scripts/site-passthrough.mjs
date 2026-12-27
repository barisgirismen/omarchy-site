import { assetId } from './lib/asset-id.mjs'
import { pluginPaths } from '../src/lib/plugin-catalogue.ts'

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
 * The same redirects in development and in the assembled static site.
 *
 * Every plugin used to be at /plugins/<id>/ or /plugins/view/?id=<id>. Its
 * page is now at /plugins/<owner>/<name>/ (src/lib/plugin-catalogue.ts,
 * pluginPaths), built or drawn in the browser, and the old addresses with
 * an id in them go there. The old explore map and development tutorial
 * aren't part of the site; their addresses go to the directory.
 */
export function createRedirects(plugins) {
  const paths = pluginPaths(plugins)
  // An id without a dot can also be an address in use: /plugins/<owner>/ or
  // one of the directory's own pages, which stay what they are.
  const taken = new Set(['publish', 'view'])
  for (const at of paths.values()) taken.add(at.split('/')[0])
  return {
    ...REDIRECTS,
    '/plugins/explore/': '/plugins/',
    '/plugins/develop/': '/plugins/',
    ...Object.fromEntries(
      plugins
        .filter((p) => paths.has(p.id) && !taken.has(assetId(p.id)))
        .map((p) => [
          `/plugins/${assetId(p.id)}/`,
          `/plugins/${paths.get(p.id)}/`,
        ]),
    ),
  }
}
