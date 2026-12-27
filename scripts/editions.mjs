#!/usr/bin/env node
// Personal, for omarchy.baris.sh only: never part of a PR.
//
// The language menu and the footer's languages normally send you to each
// edition's own site. Here, picking one applies its national theme on the
// spot (with its flag on the mark), and on the home page also moves to that
// edition's home page, built into /<code>/ beside the English site.
//
//   node editions.mjs patch <site>          edit the site before its builds
//   node editions.mjs build <site> [codes]  build the editions' home pages
//                                           and put them in dist/client
//
// Every edit checks its target first; if the site has moved on and one is
// missing, it leaves the site as it was and says so, so the deploy carries
// on without this rather than breaking.

import { spawn } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const [mode, siteArg, ...rest] = process.argv.slice(2)
const site = path.resolve(siteArg ?? '.')
const file = (rel) => path.join(site, rel)

async function patch() {
  const edits = [
    // An edition's home page is built under /<code>/.
    [
      'astro.config.mjs',
      '  site: locales[language].domain,\n',
      '  site: locales[language].domain,\n  ...(process.env.OMARCHY_EDITION_BASE\n    ? { base: process.env.OMARCHY_EDITION_BASE }\n    : {}),\n',
    ],
    // Every national theme's colours, so any can be applied on any page.
    [
      'scripts/national-theme-css.mjs',
      "      if (!id) return ''\n",
      "      if (process.env.OMARCHY_EDITIONS) {\n        const dir = fileURLToPath(new URL('../src/national-themes/', import.meta.url))\n        return readdirSync(dir)\n          .filter((name) => name.endsWith('.css'))\n          .map((name) => readFileSync(path.join(dir, name), 'utf8'))\n          .join('\\n')\n      }\n      if (!id) return ''\n",
    ],
    [
      'scripts/national-theme-css.mjs',
      "import { readFileSync } from 'node:fs'\n",
      "import { readFileSync, readdirSync } from 'node:fs'\nimport path from 'node:path'\n",
    ],
    // A national theme is a theme the site may wear and keep.
    [
      'src/lib/theme.ts',
      ')}.indexOf(s)>=0)t=s}',
      ')}.concat(Object.values(window.__editionThemes||{}).filter(Boolean)).indexOf(s)>=0)t=s}',
    ],
    [
      'src/lib/theme.ts',
      '    if (SITE_THEMES.some((t) => t.id === stored)) return stored as string\n',
      '    if (SITE_THEMES.some((t) => t.id === stored)) return stored as string\n    if (\n      stored &&\n      Object.values(\n        (window as { __editionThemes?: Record<string, string | null> })\n          .__editionThemes ?? {},\n      ).includes(stored)\n    )\n      return stored as string\n',
    ],
    // The menus stay on this site: on the home page they lead to it (in the
    // edition picked, src/lib/editions.ts), elsewhere to the page itself.
    [
      'src/i18n/site.ts',
      'export function localeHref(code: string, path: string, suffix = \'\') {\n',
      "export function localeHref(code: string, path: string, suffix = '') {\n  const home = /^\\/([^/]+\\/)?$/.exec(path)\n  if (home && (!home[1] || Object.hasOwn(locales, home[1].slice(0, -1))))\n    return '/'\n  if (path) return `${path}${suffix}`\n",
    ],
    // Enter in the menu goes the way a click does.
    [
      'src/components/LanguageSwitcher.tsx',
      '      window.location.assign(hrefFor(activeCode))\n',
      "      document\n        .querySelector<HTMLAnchorElement>(\n          `#${CSS.escape(optionId(activeCode))} a`,\n        )\n        ?.click()\n",
    ],
    // The bar and the music card are the edition's own: rebuilt, not kept.
    [
      'src/layouts/Base.astro',
      'transition:persist="site-header"',
      'transition:persist={`site-header-${language}`}',
    ],
    [
      'src/layouts/Base.astro',
      'transition:persist="music-control"',
      'transition:persist={`music-control-${language}`}',
    ],
    // Each edition is a build of its own, with its own copy of the music
    // module, so on the page after an edition's home the player didn't know
    // the sound was on: it was gone, and the track played on. The first copy
    // on the page is the one they all use.
    [
      'src/lib/music.ts',
      'export function loadMusic(): Promise<void> {',
      'function ownLoadMusic(): Promise<void> {',
    ],
    ['src/lib/music.ts', 'export const music = {', 'const ownMusic = {'],
    [
      'src/lib/music.ts',
      '/** The audio clock, for the development-time sync check. */\n',
      "type Shared = { music: typeof ownMusic; loadMusic: typeof ownLoadMusic }\nconst own: Shared = { music: ownMusic, loadMusic: ownLoadMusic }\nconst shared =\n  typeof window === 'undefined'\n    ? own\n    : ((window as { __omarchyMusic?: Shared }).__omarchyMusic ??= own)\nexport const music = shared.music\nexport const loadMusic = shared.loadMusic\n\n/** The audio clock, for the development-time sync check. */\n",
    ],
    // Each edition's national theme, for the head script and the menus.
    [
      'src/layouts/Base.astro',
      '    <script is:inline data-astro-rerun set:html={themeInitScript} />\n',
      '    <script is:inline data-astro-rerun define:vars={{ editionThemes }}>window.__editionThemes = editionThemes</script>\n    <script is:inline>(function(){if(window.__editionsWatched)return;var m=/(?:^|;\\s*)omarchy-edition=([A-Za-z-]+)/.exec(document.cookie);if(m&&m[1]!=="en"&&document.documentElement.lang!==m[1])document.documentElement.setAttribute("data-edition-pending","")})()</script>\n    <style is:inline>html[data-edition-pending] astro-island:is([component-export="SiteHeader"],[component-export="SiteFooter"]){visibility:hidden}</style>\n    <script is:inline data-astro-rerun set:html={themeInitScript} />\n',
    ],
    [
      'src/layouts/Base.astro',
      "import { ClientRouter } from 'astro:transitions'\n",
      "import { ClientRouter } from 'astro:transitions'\nimport { nationalThemeOf } from '@/lib/national-sites'\nconst editionThemes = Object.fromEntries(\n  Object.keys(locales).map((code) => [code, nationalThemeOf(code)?.id ?? null]),\n)\n",
    ],
    [
      'src/layouts/Base.astro',
      "      import { readTheme } from '@/lib/theme'\n",
      "      import { readTheme } from '@/lib/theme'\n      import { watchEditions } from '@/lib/editions'\n      watchEditions()\n",
    ],
  ]

  const texts = new Map()
  for (const [rel, from, to] of edits) {
    if (!texts.has(rel)) texts.set(rel, await readFile(file(rel), 'utf8'))
    const text = texts.get(rel)
    if (!text.includes(from)) {
      console.log(`editions: ${rel} has moved on (no "${from.trim().slice(0, 60)}"), leaving the site as it is`)
      process.exit(3)
    }
    texts.set(rel, text.replace(from, to))
  }
  for (const [rel, text] of texts) await writeFile(file(rel), text)

  await writeFile(
    file('src/lib/editions.ts'),
    `import { navigate } from 'astro:transitions/client'
import type { TransitionBeforePreparationEvent } from 'astro:transitions/client'
import { applyTheme } from '@/lib/theme'

// Personal, omarchy.baris.sh only (combined-tools/scripts/editions.mjs).
// Picking a language in the menu or the footer wears its national theme at
// once, as picking a theme does, and the home page is then drawn in that
// edition, at the home page's own address: its build lives at /<code>/,
// which the router loads in the address's place, and the site's Cloudflare
// worker serves at / on a reload, from the cookie set here.
const STOCK = 'omarchy-site-stock-theme'
const COOKIE = 'omarchy-edition'

type Themes = Record<string, string | null>
const themes = () =>
  (window as { __editionThemes?: Themes }).__editionThemes ?? {}
const edition = () =>
  new RegExp('(?:^|;\\\\s*)' + COOKIE + '=([^;]+)').exec(document.cookie)?.[1] ??
  'en'
const isHome = (path: string) => path === '/' || path === '/index.html'

// The navbar and the footer, in the edition picked, on every page: the
// edition's home page has them, and they're taken from there. A link keeps
// them across the swap (persisted, with the new page's props); a page
// loaded on its own takes them from the home page as it arrives, hidden
// until then (data-edition-pending, set in the head).
const CHROME = ['SiteHeader', 'SiteFooter']
const island = (root: ParentNode, name: string) =>
  root.querySelector<HTMLElement>('astro-island[component-export="' + name + '"]')
const homes = new Map<string, Promise<Document>>()
const ready = new Map<string, Document>()
const homeOf = (code: string) => {
  let home = homes.get(code)
  if (!home) {
    home = fetch(code === 'en' ? '/' : '/' + code + '/', { credentials: 'same-origin' })
      .then((res) => res.text())
      .then((html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html')
        ready.set(code, doc)
        return doc
      })
    homes.set(code, home)
    home.catch(() => homes.delete(code))
  }
  return home
}

// Islands set to render afresh (client="only") wait for this directive,
// which a page only has if it has an island of its own like that.
const astro = ((window as { Astro?: Record<string, unknown> }).Astro ??= {})
astro.only ??= async (load: () => Promise<() => Promise<void>>) => {
  const hydrate = await load()
  await hydrate()
}

// A page's navbar and footer swapped for the edition's: the edition's
// component, with the page's own props (its path, whether it has a hero).
function dress(page: Document, home: Document, code: string) {
  for (const name of CHROME) {
    const from = island(home, name)
    const here = island(page, name)
    if (!from || !here || here.getAttribute('data-edition') === code) continue
    const next = page.importNode(from, true) as HTMLElement
    const props = here.getAttribute('props')
    if (props) next.setAttribute('props', props)
    // Rendered afresh rather than hydrated over the home page's markup,
    // which marks no section, has the home page's hero, and whose differing
    // attributes React wouldn't patch up. The markup stays till then.
    next.setAttribute('client', 'only')
    next.setAttribute('data-edition', code)
    if (name === 'SiteHeader')
      next.setAttribute('data-astro-transition-persist', 'site-header-' + code)
    else next.removeAttribute('data-astro-transition-persist')
    here.replaceWith(next)
  }
}

async function wear(code: string) {
  try {
    dress(document, await homeOf(code), code)
  } finally {
    document.documentElement.removeAttribute('data-edition-pending')
  }
}

export function watchEditions() {
  const win = window as { __editionsWatched?: boolean }
  if (win.__editionsWatched) return
  win.__editionsWatched = true

  // Arriving on a page in another edition than the one picked.
  if (edition() !== 'en') void homeOf(edition()).catch(() => {})
  if (document.documentElement.hasAttribute('data-edition-pending')) {
    window.setTimeout(() => document.documentElement.removeAttribute('data-edition-pending'), 2500)
    void wear(edition())
  }

  // The home page, in the edition picked, at its own address.
  document.addEventListener('astro:before-preparation', (event) => {
    const preparation = event as TransitionBeforePreparationEvent
    const code = edition()
    if (code === 'en' || !isHome(preparation.to.pathname)) return
    const load = preparation.loader
    preparation.loader = async () => {
      const to = preparation.to
      preparation.to = new URL('/' + code + '/', to)
      try {
        await load()
      } finally {
        preparation.to = to
      }
    }
  })

  // A page another edition built comes in with the picked edition's
  // navbar and footer already in it, by a link or back and forward alike;
  // if that edition's home page isn't fetched yet, they follow it in.
  document.addEventListener('astro:before-swap', (event) => {
    const code = edition()
    const incoming = (event as unknown as { newDocument: Document }).newDocument
    if (code === 'en' || incoming.documentElement.lang === code) return
    const home = ready.get(code)
    if (home) dress(incoming, home, code)
    else {
      incoming.documentElement.setAttribute('data-edition-pending', '')
      document.addEventListener('astro:after-swap', () => void wear(code), { once: true })
    }
  })

  // Pointing at a language fetches its home page ahead of the click.
  document.addEventListener(
    'pointerover',
    (event) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[hreflang]')
      if (!link || !(link.hreflang in themes()) || link.hreflang === 'en') return
      void homeOf(link.hreflang).catch(() => {})
    },
    { passive: true },
  )

  document.addEventListener(
    'click',
    (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[hreflang]')
      const all = themes()
      const code = link?.hreflang
      if (!link || !code || !(code in all)) return
      event.preventDefault()
      const current = document.documentElement.dataset.theme ?? ''
      try {
        if (!Object.values(all).includes(current)) localStorage.setItem(STOCK, current)
      } catch {}
      let stock = 'tokyo-night'
      try {
        stock = localStorage.getItem(STOCK) || stock
      } catch {}
      applyTheme(all[code] ?? stock)
      document.cookie =
        code === 'en'
          ? COOKIE + '=; path=/; max-age=0; samesite=lax'
          : COOKIE + '=' + code + '; path=/; max-age=31536000; samesite=lax'
      // Close the menu it came from.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      link.blur()
      if (isHome(location.pathname)) {
        if (document.documentElement.lang !== code) navigate('/', { history: 'replace' })
      } else void wear(code)
    },
    true,
  )
}
`,
  )
  console.log('editions: patched')
}

function run(cmd, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (out += d))
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${args.join(' ')}: ${code}\n${out.slice(-2000)}`))))
  })
}

async function build() {
  const locales = JSON.parse(await readFile(file('src/i18n/locales.json'), 'utf8'))
  const codes = (rest.length ? rest : Object.keys(locales)).filter((c) => c !== 'en' && locales[c])
  // One build already keeps about two cores busy and takes 2 GB: six at once
  // cost 30% more CPU and twice the memory for the same wait.
  const workers = Math.min(Number(process.env.EDITION_WORKERS) || 2, codes.length)
  // Each worker builds in its own copy, with only the home page in it.
  const base = await mkdtemp(path.join(os.tmpdir(), 'omarchy-editions-'))
  const copies = []
  for (let w = 0; w < workers; w++) {
    const copy = path.join(base, `w${w}`)
    await mkdir(copy, { recursive: true })
    for (const entry of await readdir(site)) {
      if (['node_modules', 'dist', '.git', '.astro', 'public'].includes(entry)) continue
      await cp(path.join(site, entry), path.join(copy, entry), { recursive: true })
    }
    // Its own node_modules (Astro resolves through a symlink to the wrong
    // root): hard links on Linux, clones on macOS, both nearly free.
    await run('cp', [process.platform === 'darwin' ? '-cR' : '-al', path.join(site, 'node_modules'), path.join(copy, 'node_modules')])
    const pages = path.join(copy, 'src/pages')
    for (const entry of await readdir(pages)) if (entry !== 'index.astro') await rm(path.join(pages, entry), { recursive: true, force: true })
    copies.push(copy)
  }
  const queue = [...codes]
  const done = []
  const failed = []
  await Promise.all(
    copies.map(async (copy) => {
      for (let code = queue.shift(); code; code = queue.shift()) {
        const started = Date.now()
        try {
          await run(process.execPath, [path.join(copy, 'node_modules/astro/bin/astro.mjs'), 'build'], {
            cwd: copy,
            env: { ...process.env, PUBLIC_SITE_LOCALE: code, OMARCHY_EDITIONS: '1', OMARCHY_EDITION_BASE: `/${code}` },
          })
          const out = path.join(copy, 'dist', code)
          const to = path.join(site, 'dist/client', code)
          await mkdir(to, { recursive: true })
          await cp(path.join(out, 'index.html'), path.join(to, 'index.html'))
          if (existsSync(path.join(out, '_astro'))) await cp(path.join(out, '_astro'), path.join(to, '_astro'), { recursive: true })
          done.push(code)
          console.log(`editions: ${code} in ${((Date.now() - started) / 1000).toFixed(1)}s`)
        } catch (error) {
          failed.push(code)
          console.log(`editions: ${code} failed: ${String(error.message).slice(0, 400)}`)
        }
      }
    }),
  )
  await rm(base, { recursive: true, force: true })
  console.log(`editions: built ${done.length}, failed ${failed.length}${failed.length ? ' (' + failed.join(' ') + ')' : ''}`)
}

if (mode === 'patch') await patch()
else if (mode === 'build') await build()
else {
  console.log('usage: editions.mjs patch|build <site> [codes]')
  process.exit(2)
}
