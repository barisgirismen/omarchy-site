#!/usr/bin/env node
/**
 * Refreshes src/data/makers.json from the public GitHub profiles of everyone
 * who made a listed theme or plugin, 75 to a request. It needs GITHUB_TOKEN,
 * as GitHub answers these to nobody without one.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { ownerOf } from '../src/lib/plugin-catalogue.ts'
import { makerProfile } from './lib/maker-profile.mjs'

const file = (name) => new URL(`../src/data/${name}.json`, import.meta.url)
const read = async (name) => JSON.parse(await readFile(file(name), 'utf8'))

const token = process.env.GITHUB_TOKEN
if (!token) {
  console.warn('makers.json: left as it was, no GITHUB_TOKEN')
  process.exit()
}

const FIELDS = `login
  ... on User { name twitterUsername websiteUrl bio location company hasSponsorsListing socialAccounts(first: 10) { nodes { url } } }
  ... on Organization { name twitterUsername websiteUrl description location hasSponsorsListing }`

async function profiles(logins) {
  const ask = logins.map(
    (login, i) =>
      `m${i}: repositoryOwner(login: ${JSON.stringify(login)}) { ${FIELDS} }`,
  )
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query: `{ ${ask.join('\n')} }` }),
    signal: AbortSignal.timeout(45_000),
  })
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  const { data, errors = [] } = await res.json()
  // Someone can have left GitHub.
  const failed = errors.find(({ type }) => type !== 'NOT_FOUND')
  if (!data || failed) throw new Error(failed?.message ?? 'no answer')
  // A renamed account answers under its new name.
  return logins.flatMap((login, i) =>
    data[`m${i}`]?.login.toLowerCase() === login
      ? [[login, makerProfile(data[`m${i}`])]]
      : [],
  )
}

const { plugins } = await read('plugins')
const { themes } = await read('themes')
const authors = new Set(
  themes.filter((theme) => !theme.stock).map(({ author }) => author),
)
const owners = plugins.filter((p) => !p.builtIn).map((p) => ownerOf(p.repo))
const logins = [
  ...new Set(
    [...authors, ...owners].filter(Boolean).map((login) => login.toLowerCase()),
  ),
].sort()

try {
  const found = []
  for (let i = 0; i < logins.length; i += 75)
    found.push(...(await profiles(logins.slice(i, i + 75))))
  if (found.length < logins.length / 2)
    throw new Error(`only ${found.length} of ${logins.length} profiles`)
  const given = found.filter(([, profile]) => Object.keys(profile).length)
  // One to a line, so a refresh's diff shows who changed.
  await writeFile(
    file('makers'),
    `{\n${given.map((entry) => entry.map((part) => JSON.stringify(part)).join(':')).join(',\n')}\n}\n`,
  )
  // The theme directory's script carries its makers' names, so only theirs.
  const makers = Object.fromEntries(given)
  const names = [...authors].flatMap((author) => {
    const login = author?.toLowerCase()
    return makers[login]?.name ? [[login, makers[login].name]] : []
  })
  await writeFile(
    file('theme-maker-names'),
    `${JSON.stringify(Object.fromEntries(names.sort()), null, 2)}\n`,
  )
  console.log(`makers.json: ${given.length} of ${logins.length} profiles`)
} catch (error) {
  process.exitCode = 1
  console.warn(`makers.json: left as it was, ${error.message}`)
}
