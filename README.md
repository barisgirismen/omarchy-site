# Omarchy

Beautiful, Fun & Agentic Linux by DHH.

See https://github.com/omacom/omarchy for more.

## Working on the site

Use Node 24 or newer and Python 3.13. Run `npm ci`, then `npm run dev` (or `bin/serve`) to preview the Astro site.
`npm run build` produces the static site in `dist/client`; `npm run parity`
checks its page URLs and verifies that passthrough files are unchanged.
Run `npm run lint`, `npm run typecheck`, and `npm test` before pushing.
Pull requests run those checks, a build, and parity in GitHub Actions;
Cloudflare deploys every push to `master`.

Cloudflare Workers previews use the same static output. `wrangler.jsonc`
runs `npm run build` before uploading `dist/client`, including the installers
and legacy assets. In Workers Builds, use the repository root, leave the
separate build command empty, and keep `npx wrangler versions upload` as the
non-production deploy command. The configured Worker name is `omarchy`.
Wrangler is pinned in the lockfile; it does not need an Astro server adapter.
Run `npx wrangler deploy --dry-run` to check the build and configuration
without uploading or deploying.

Development serves the same installers, downloads, legacy pages, and redirects
as the assembled site. Page components have separate browser entries so a
manual or news visit does not load the homepage's interactive showcases.

The HTML under the standalone page directories, `manual/`, and
dated `news/` directories is **content input**, not a second site design.
`scripts/port_content.py` extracts it into `src/data` on every build. Keep
layout, navigation, and styling in `src/`; preview through the dev server.
After editing content inputs, run `npm run port` to refresh the dev data.

- Edit standalone page content in its existing `index.html`. Page directories are discovered automatically; there is no route or translation allowlist.
- Add standalone pages as `content/<path>.md` with YAML frontmatter (`title`, optional `seoTitle` and `description`), then run `npm run port`. All pages are automatically routed and their metadata and prose enter the shared translation pipeline. News under `content/news/` uses its existing separate pipeline. Set `presentation: principles` for compact linked headings, as in `content/doctrine.md`.
- Edit the homepage announcement in `src/data/banner.json` (`null` hides it).
- Run `bin/build-news` after editing Markdown in `content/news/`; it updates
  article inputs, images, and the RSS feed.
- Run `bin/build-manual [path/to/omarchy/manual]` to refresh manual inputs and
  images. The Astro site builds its table of contents and search index. The
  Refresh the manual workflow does this daily from omarchy's latest release, or
  from the commit `bin/manual-ref` pins for it.

Social cards use the site's theme palettes and existing translations: 51 languages
in all 23 themes. `npm run build:social` regenerates every 1200×630 PNG under
`public/brand/social/`; normal builds regenerate only the active language.
Each page selects a stable theme from its canonical path, and its locale selects
the translated card. English cards stay at the directory root; other languages
use a locale subdirectory. After changing palettes, themes, or card copy,
regenerate and commit the images. Bundled font subsets support all scripts;
see [font maintenance](scripts/fonts/social/README.md) when adding characters.
Social platforms may retain cached previews for already-shared links.

The screensaver and the Discord redirect are still served
directly. Their styles, fonts, and scripts remain under `assets/`, alongside
shared images and public downloads.

## Themes

Themes aren't in this repository. [omarchy.org/themes](https://omarchy.org/themes/)
lists the ones Omarchy ships and the ones in the
[theme registry](https://github.com/omacom/omarchy-theme-registry), where you
submit yours. [Publish a theme](https://omarchy.org/themes/publish/) says what
it needs.

`npm run refresh-data` reads the registry's catalog and the stock themes of the
current release into `src/data/themes.json`, which the directory loads, and
`src/data/theme-details.json`, the rest of each theme's page. CI runs it every
six hours. Previews load from the registry's CDN.

## Plugins

Plugins aren't in this repository. [omarchy.org/plugins](https://omarchy.org/plugins/)
lists the ones in the
[marketplace](https://github.com/omacom/omarchy-plugin-marketplace), where you
submit yours. [Publish a plugin](https://omarchy.org/plugins/publish/) says what
it needs.

`npm run refresh-data` reads the marketplace's catalog into
`src/data/plugins.json`. The build makes pages for Omarchy's own plugins and
the homepage's. The rest are drawn in the browser at their own address, from
the files in `/data/plugins/` (see `src/lib/clean-routes.ts`).

## Makers

[omarchy.org/makers](https://omarchy.org/makers/) lists everyone who made a
listed theme or plugin. `npm run refresh-data` reads their public GitHub
profiles into `src/data/makers.json`, given a `GITHUB_TOKEN`. It leaves out
email addresses, phone numbers and locations that are a street address.

## Translations

The site uses shared components with separate language catalogues and domain builds.
English changes publish immediately. GitHub Actions fills in missing main-site copy and news translations with Muse afterward, then deploys the language sites. Existing human translations are preserved. See [the translation guide](docs/translations.md) for queues, local previews, and adding a language or domain.

## AI assistance

Codex assisted with theme integration and review in this fork.
