// Run after a build with an authenticated GitHub CLI, then rebuild the site.
// Refresh public links, bios and locations together for the logins in the maker catalogue.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { makerLinks, makerLocation } from './lib/maker-links.mjs'

const dir = 'dist/client/data/makers/'
const logins = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .flatMap((name) => Object.keys(JSON.parse(readFileSync(dir + name, 'utf8'))))
  .sort()
if (!logins.length) throw Error('No makers in the built catalogue')
const output = {}
const bios = {}
const locations = {}
let missing = 0
for (let i = 0; i < logins.length; i += 75) {
  const batch = logins.slice(i, i + 75)
  const query =
    'query { ' +
    batch
      .map(
        (login, j) =>
          'm' +
          j +
          ':repositoryOwner(login:' +
          JSON.stringify(login) +
          '){...Profile}',
      )
      .join(' ') +
    ' } fragment Profile on RepositoryOwner { login ... on User {twitterUsername websiteUrl bio location} ... on Organization {twitterUsername websiteUrl description location} }'
  const result = spawnSync('gh', ['api', 'graphql', '-f', 'query=' + query], {
    encoding: 'utf8',
    timeout: 45000,
  })
  if (!result.stdout) throw result.error ?? Error(result.stderr)
  const { data, errors = [] } = JSON.parse(result.stdout)
  if (
    !data ||
    errors.some((e) => e.type !== 'NOT_FOUND') ||
    (result.status && !errors.length)
  )
    throw Error(result.stderr || JSON.stringify(errors.slice(0, 1)))
  batch.forEach((login, j) => {
    const profile = data['m' + j]
    if (!profile || profile.login.toLowerCase() !== login) {
      missing++
      return
    }
    const bio = (profile.bio ?? profile.description)?.trim()
    if (bio) bios[login] = bio
    const location = makerLocation(profile)
    if (location) locations[login] = location
    const links = makerLinks(profile)
    if (links.x || links.website) output[login] = links
  })
  if (i % 750 === 0) console.log(i + batch.length, 'of', logins.length)
}
console.log({
  total: logins.length,
  missing,
  withBios: Object.keys(bios).length,
  withLocations: Object.keys(locations).length,
  withLinks: Object.keys(output).length,
})
writeFileSync(
  'src/data/maker-links.json',
  JSON.stringify(output, null, 2) + '\n',
)
writeFileSync('src/data/maker-bios.json', JSON.stringify(bios, null, 2) + '\n')
writeFileSync(
  'src/data/maker-locations.json',
  JSON.stringify(locations, null, 2) + '\n',
)
