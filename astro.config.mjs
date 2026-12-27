import locales from './src/i18n/locales.json' with { type: 'json' }
import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { devPassthrough } from './scripts/dev-passthrough.mjs'
import { langNameFonts, vietnameseFaces } from './scripts/lang-name-fonts.mjs'
import { slimFonts } from './scripts/slim-fonts.mjs'
import { nationalThemeCss } from './scripts/national-theme-css.mjs'
import { nationalThemeOf } from './src/lib/national-sites.ts'
import { manualLinks } from './scripts/manual-links.mjs'
import { scriptName } from './src/lib/language-switcher.ts'
import { intlData } from './src/i18n/intl-data.ts'
import { fontFilesFor } from './src/lib/font-subsets.ts'

const language = process.env.PUBLIC_SITE_LOCALE || 'en'
if (!Object.hasOwn(locales, language))
  throw new Error(`Unknown site language: ${language}`)
const homeTheme = nationalThemeOf(language)
const catalogue = `./src/i18n/messages/${locales[language].contentLocale ?? language}.json`
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')

// The brand-face files this edition's own text is drawn from, picked off the
// stylesheet's unicode ranges for the letters of its catalogue, plus Latin:
// digits, commands and URLs are Latin on every page. The layout preloads them.
// The Vietnamese edition declares its own faces again after the stylesheet's.
const fontFiles = fontFilesFor(
  read('./src/styles.css') + (language === 'vi' ? vietnameseFaces() : ''),
  `${Object.values(JSON.parse(read(catalogue))).join('')}Omarchy 0.`,
  ['Geist Variable', 'JetBrains Mono Variable'],
)

// The static assembler and deployment workflows share dist/client.
export default defineConfig({
  server: { port: 3113 },
  output: 'static',
  site: locales[language].domain,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  outDir: language === 'en' ? './dist/client' : `./dist/${language}`,
  integrations: [react()],
  vite: {
    define: {
      __MANUAL_LINKS__: JSON.stringify(
        manualLinks(locales[language].contentLocale ?? language),
      ),
      __SCRIPT_NAMES__: JSON.stringify(
        Object.fromEntries(
          [...new Set(Object.values(locales).map((l) => l.script))].map(
            (script) => [script, scriptName(script, language)],
          ),
        ),
      ),
      __EDITION_INTL__: JSON.stringify(
        intlData(locales[language].formatLocale),
      ),
      __HOME_THEME__: JSON.stringify(homeTheme),
      __FONT_FILES__: JSON.stringify(fontFiles),
    },
    plugins: [
      nationalThemeCss(homeTheme?.id),
      langNameFonts(language),
      slimFonts(),
      tailwindcss(),
      devPassthrough(),
    ],
    optimizeDeps: {
      entries: ['!src/parked/**'],
      // Discover the router up front so Vite won't reload during first hydration.
      include: ['astro/virtual-modules/transitions-*.js'],
    },
    resolve: {
      // Array form: exact entries first, so the shims win over the prefixes.
      alias: [
        {
          find: './current-messages.ts',
          replacement: path.resolve(catalogue),
        },
        {
          find: '@locale',
          replacement: path.resolve(
            `./src/i18n/${locales[language].contentLocale ?? language}`,
          ),
        },
        {
          find: '@/lib/content',
          replacement: path.resolve('./src/astro/content-client.ts'),
        },
        {
          find: '@/lib/plugins',
          replacement: path.resolve('./src/astro/plugins-client.ts'),
        },
        {
          find: '@tanstack/react-router',
          replacement: path.resolve('./src/astro/router-shim.tsx'),
        },
        { find: '@', replacement: path.resolve('./src') },
        { find: '#', replacement: path.resolve('./src') },
      ],
    },
  },
})
