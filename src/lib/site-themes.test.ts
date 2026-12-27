import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { REPLACED_THEMES, STOCK_THEMES } from './site-themes.ts'

test('every stock theme has a desktop preview and a matching CSS palette', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8')
  for (const { id, light } of STOCK_THEMES) {
    const image = readFileSync(
      new URL(`../../assets/images/theme-previews/${id}.webp`, import.meta.url),
    )
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', id)
    const palette = css.split(`[data-theme='${id}'] {`)[1]?.split('}')[0]
    assert.ok(palette, id)
    assert.ok(
      palette.includes(`color-scheme: ${light ? 'light' : 'dark'};`),
      id,
    )
  }
})

test('a replaced theme is gone, and leads to one that ships', () => {
  const ids = STOCK_THEMES.map((theme) => theme.id)
  for (const [old, next] of Object.entries(REPLACED_THEMES)) {
    assert.ok(!ids.includes(old), old)
    assert.ok(next && ids.includes(next), old)
  }
})
