import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fontFilesFor } from './font-subsets.ts'

const stylesheet = readFileSync(
  new URL('../styles.css', import.meta.url),
  'utf8',
)
const brand = ['Geist Variable', 'JetBrains Mono Variable']
const files = (text: string) =>
  fontFilesFor(stylesheet, text, brand).map((file) =>
    file.replace('-wght-normal.woff2', ''),
  )

test('Latin text needs the Latin files alone', () => {
  assert.deepEqual(files('Omarchy 4.6: Beautiful, fun & agentic Linux'), [
    'geist-latin',
    'jetbrains-mono-latin',
  ])
  assert.deepEqual(files('Linux élégant, à la française'), [
    'geist-latin',
    'jetbrains-mono-latin',
  ])
})

test('Latin Extended letters add the Latin Extended files', () => {
  for (const text of ['eğlenceli', 'Piękny', 'țară', 'Čeština']) {
    assert.ok(files(text).includes('geist-latin-ext'), text)
    assert.ok(files(text).includes('jetbrains-mono-latin-ext'), text)
  }
})

test('a letter claimed by a later face comes from that face', () => {
  // The Vietnamese faces are declared after the Latin Extended ones and
  // claim ă and đ too, so Romanian and Croatian draw them from there.
  assert.deepEqual(files('ă'), [
    'geist-vietnamese',
    'jetbrains-mono-vietnamese',
  ])
  assert.deepEqual(files('đ'), [
    'geist-vietnamese',
    'jetbrains-mono-vietnamese',
  ])
})

test('a script one face lacks takes only the other face', () => {
  assert.deepEqual(files('Ωραίο'), ['jetbrains-mono-greek'])
  assert.deepEqual(files('Красивый'), [
    'geist-cyrillic',
    'jetbrains-mono-cyrillic',
  ])
  assert.deepEqual(files('美しい'), [])
})

test('italic faces are left out unless asked for', () => {
  assert.deepEqual(
    fontFilesFor(stylesheet, 'ğ', ['JetBrains Mono Variable'], 'italic'),
    ['jetbrains-mono-latin-ext-wght-italic.woff2'],
  )
})
