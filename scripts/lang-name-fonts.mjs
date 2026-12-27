// A Vite plugin serving `virtual:lang-name-fonts.css`: the brand faces cut
// down to the letters of the language names.
//
// The footer lists every language in its own name, and the language menu does
// too. A page fetches every font subset its text touches, so those few names
// would make every site fetch the whole Cyrillic, Greek and Vietnamese files
// (and Latin Extended on English). Instead the names are set in
// 'JetBrains Mono Names' (footer) and 'Geist Names' (menu): the same faces,
// holding only the letters the names use beyond Latin, a few KB in all.
//
// Letters the site's own language already pulls in are left out, so a
// Russian site keeps setting the Cyrillic names from the full Cyrillic file
// it loads anyway. Letters a face does not have (Geist has no Greek) are left
// out too, and fall to the next face in the stack as before.
//
// The Vietnamese site also gets its own faces declared again here, after the
// stylesheet's Latin ones: where ranges overlap the last face wins, and every
// letter Vietnamese writes (ă, đ, ơ, ư among them) is in the Vietnamese file,
// so it need not fetch Latin Extended too.
//
// Built from src/i18n/locales.json on every dev start and build, so a new
// language's letters come with it.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'

const ID = 'virtual:lang-name-fonts.css'
const root = fileURLToPath(new URL('..', import.meta.url))

const FACES = [
  { family: 'JetBrains Mono Names', pkg: 'jetbrains-mono' },
  { family: 'Geist Names', pkg: 'geist' },
]

/** The upright @font-face blocks of a @fontsource-variable package. */
function subsetsOf(pkg) {
  const dir = path.join(root, `node_modules/@fontsource-variable/${pkg}`)
  const css = readFileSync(path.join(dir, 'index.css'), 'utf8')
  return [...css.matchAll(/@font-face\s*{([^}]*)}/g)]
    .map(([, block]) => ({
      file: block.match(/url\(\.\/(files\/[^)]+-wght-normal\.woff2)\)/)?.[1],
      weight: block.match(/font-weight:\s*([^;]+);/)?.[1],
      ranges: block
        .match(/unicode-range:\s*([^;]+);/)?.[1]
        .split(',')
        .map((r) => r.trim().replace(/^U\+/, '').split('-'))
        .map(([a, b = a]) => [parseInt(a, 16), parseInt(b, 16)]),
    }))
    .filter((s) => s.file && s.ranges)
    .map((s) => ({
      ...s,
      name: s.file.slice(`files/${pkg}-`.length, -'-wght-normal.woff2'.length),
      path: path.join(dir, s.file),
    }))
}

const has = (subset, cp) => subset.ranges.some(([a, b]) => cp >= a && cp <= b)

/** Which file a letter comes from. Latin Extended wins where ranges overlap,
 *  as the stylesheet declares the Latin faces last. */
function sourceOf(subsets, cp) {
  if (
    has(
      subsets.find((s) => s.name === 'latin'),
      cp,
    )
  )
    return 'latin'
  const ext = subsets.find((s) => s.name === 'latin-ext')
  if (ext && has(ext, cp)) return ext.name
  return subsets.find((s) => has(s, cp))?.name
}

const codepoints = (text) => [...text].map((c) => c.codePointAt(0))
const hex = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`

async function build(language) {
  const locales = JSON.parse(
    readFileSync(path.join(root, 'src/i18n/locales.json'), 'utf8'),
  )
  const letters = [
    ...new Set(Object.values(locales).flatMap((l) => codepoints(l.name))),
  ].sort((a, b) => a - b)
  const outDir = path.join(
    root,
    'node_modules/.cache/lang-name-fonts',
    language,
  )
  mkdirSync(outDir, { recursive: true })
  const faces = language === 'vi' ? vietnameseFaces(outDir) : []
  for (const { family, pkg } of FACES) {
    const subsets = subsetsOf(pkg)
    // The files this site loads for its own text: Latin, and those its own
    // name's letters come from.
    const own = new Set(
      codepoints(locales[language].name).map((cp) => sourceOf(subsets, cp)),
    )
    own.add('latin')
    const groups = new Map()
    for (const cp of letters) {
      const source = sourceOf(subsets, cp)
      if (!source || own.has(source)) continue
      groups.set(source, [...(groups.get(source) ?? []), cp])
    }
    for (const [name, cps] of groups) {
      const subset = subsets.find((s) => s.name === name)
      const font = await subsetFont(
        readFileSync(subset.path),
        String.fromCodePoint(...cps),
        {
          targetFormat: 'woff2',
        },
      )
      const file = `${pkg}-names-${name}.woff2`
      writeIfChanged(path.join(outDir, file), font)
      faces.push(`@font-face {
  font-family: '${family}';
  font-style: normal;
  font-display: swap;
  font-weight: ${subset.weight};
  src: url('./${file}?no-inline') format('woff2');
  unicode-range: ${cps.map(hex).join(',')};
}`)
    }
  }
  const css = path.join(outDir, 'fonts.css')
  writeIfChanged(css, faces.join('\n') + '\n')
  return css
}

/** The stylesheet's Vietnamese @font-face blocks, pointed at from outDir. */
export function vietnameseFaces(outDir = root) {
  const styles = path.join(root, 'src/styles.css')
  return [...readFileSync(styles, 'utf8').matchAll(/@font-face\s*{[^}]*}/g)]
    .map(([block]) => block)
    .filter((block) => block.includes('-vietnamese-'))
    .map((block) =>
      block.replace(/url\('([^']+)'\)/, (_, url) => {
        const file = path.resolve(path.dirname(styles), url)
        return `url('${path.relative(outDir, file)}')`
      }),
    )
}

function writeIfChanged(file, data) {
  try {
    if (Buffer.from(data).equals(readFileSync(file))) return
  } catch {}
  writeFileSync(file, data)
}

export function langNameFonts(language) {
  let css
  return {
    name: 'lang-name-fonts',
    resolveId: (source) =>
      source === ID ? (css ??= build(language)) : undefined,
  }
}
