import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { imageMetadata } from 'astro/assets/utils'
import { translateHtml } from '../i18n/content'
import { t } from '../i18n/site'
import { manualChapters } from './manual-chapters'
import pagesJson from '../data/pages.json'
import pluginsJson from '../data/plugins.json'
import { FEATURED_PLUGIN_IDS } from '../lib/featured-plugins'
import { pluginCommunity } from '../lib/plugin-community'
import type { PluginCommunity } from '../lib/plugin-community'
import { loadNews, summarize } from '../lib/news'
import type { NewsPost, NewsSummary } from '../lib/news'
import { toEntry } from '../lib/plugin-catalogue'
import type { PluginEntry } from '../lib/plugin-catalogue'
import { pluginEntries, pluginNav, pluginRecord } from './plugins-data'

export type { ManualChapter } from './manual-chapters'
export type { NewsPost, NewsSummary }
export type PortedPage = {
  title: string
  html: string
  seoTitle?: string
  description?: string
  presentation?: string
}

const HEADING_LINK =
  /<h([23])([^>]*)>([\s\S]*?)\s*<a class="manual__heading-link"([^>]*)>#<\/a><\/h\1>/g

function retargetContentsLink(html: string) {
  return html.replace(/href="\/manual\/toc\/?"/g, 'href="/manual/"')
}

function foldHeadingLinks(html: string) {
  return html.replace(
    HEADING_LINK,
    (_whole, level: string, attrs: string, text: string, linkAttrs: string) => {
      // The folded link holds the heading's text, which names it. Its "Link
      // to this section" label would name the heading too, and every section
      // would read the same in a screen reader's list of headings.
      const link = linkAttrs.replace(/\s*aria-label="[^"]*"/, '')
      return (
        `<h${level}${attrs}><a class="manual__heading-link"${link}>${text}` +
        `<span class="manual__hash" aria-hidden="true">#</span></a></h${level}>`
      )
    },
  )
}

const MANUAL_IMAGE = /<img src="\/manual\/images\/([^"]+)"/g

/** Sizes the chapter's pictures from their files, so each holds its space
 *  before it loads, and leaves the ones after the first until they're near.
 *  The first is often in view as the chapter opens, and the largest thing
 *  there, so it loads with the page. */
async function sizeImages(html: string) {
  const sizes = new Map<string, string>()
  for (const [, file] of html.matchAll(MANUAL_IMAGE)) {
    const { width, height } = await imageMetadata(
      await readFile(path.resolve('manual/images', file)),
      file,
    )
    sizes.set(file, `width="${width}" height="${height}"`)
  }
  let seen = 0
  return html.replace(
    MANUAL_IMAGE,
    (whole, file: string) =>
      `${whole} ${sizes.get(file)}${seen++ ? ' loading="lazy"' : ''} decoding="async"`,
  )
}

const HEADING = /<h([23])[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: '\u00a0',
}

/** Plain text of a heading's HTML, without its trailing "#" link. */
function headingText(html: string) {
  return html
    .replace(/<a class="manual__heading-link"[^>]*>#<\/a>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, (whole, name: string) =>
      name.startsWith('#x')
        ? String.fromCodePoint(parseInt(name.slice(2), 16))
        : name.startsWith('#')
          ? String.fromCodePoint(Number(name.slice(1)))
          : (ENTITIES[name] ?? whole),
    )
    .trim()
}

/** The chapter's sections, for its "On this page" list. */
export function chapterHeadings(html: string) {
  return [...html.matchAll(HEADING)].map(([, level, id, inner]) => ({
    id,
    level: Number(level) as 2 | 3,
    text: headingText(inner),
  }))
}

const chapters = manualChapters

export function getManualToc() {
  return chapters.map(({ slug, title }) => ({ slug, title }))
}

export async function getManualChapter(slug: string) {
  const found = chapters.find((c) => c.slug === slug) ?? null
  const chapter = found
    ? {
        ...found,
        html: await sizeImages(
          retargetContentsLink(foldHeadingLinks(found.html)),
        ),
        headings: chapterHeadings(found.html),
      }
    : null
  const index = chapters.findIndex((c) => c.slug === slug)
  return {
    chapter,
    toc: getManualToc(),
    prev:
      index > 0
        ? { slug: chapters[index - 1].slug, title: chapters[index - 1].title }
        : null,
    next:
      index >= 0 && index < chapters.length - 1
        ? { slug: chapters[index + 1].slug, title: chapters[index + 1].title }
        : null,
  }
}

export async function getNewsIndex(): Promise<Array<NewsSummary>> {
  return summarize(await loadNews())
}

export async function getNewsPost(slug: string): Promise<NewsPost | null> {
  const posts = await loadNews()
  return posts.find((p) => p.slug === slug) ?? null
}

const pages = pagesJson as Record<string, PortedPage>

export function getPortedPage(path: string): PortedPage | null {
  const page = pages[path]
  return page
    ? {
        ...page,
        title: t(page.title),
        seoTitle: page.seoTitle ? t(page.seoTitle) : undefined,
        description: page.description ? t(page.description) : undefined,
        html: translateHtml(page.html),
      }
    : null
}

export function getPortedSlugs(): Array<string> {
  return Object.keys(pages)
}

export function getPluginHighlights(): {
  top: Array<PluginEntry>
  total: number
  community: PluginCommunity
} {
  // The catalogue is refreshed from the marketplace on a schedule, and the
  // marketplace delists a plugin whose repository disappears. Skip it here so
  // a delisting never stops the site from deploying.
  const top = FEATURED_PLUGIN_IDS.flatMap((id) => {
    const plugin = pluginRecord(id)
    if (!plugin)
      console.warn(`Featured plugin missing from the catalogue: ${id}`)
    return plugin ? [toEntry(plugin)] : []
  })
  const nav = pluginNav()
  const { generatedAt } = pluginsJson as { generatedAt: string }
  return {
    top,
    total: nav.community + nav.builtin,
    community: pluginCommunity(pluginEntries(), generatedAt),
  }
}
