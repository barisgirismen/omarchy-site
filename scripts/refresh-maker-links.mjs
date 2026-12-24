// Run after a build with an authenticated GitHub CLI, then rebuild the site.
// Refresh public names, links, bios and locations together for the logins in the maker catalogue.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import {
  makerCompany,
  makerLinks,
  makerLocation,
  makerName,
} from './lib/maker-links.mjs'

const dir = 'dist/client/data/makers/'
const makers = Object.assign(
  {},
  ...readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(dir + name, 'utf8'))),
)
const logins = Object.keys(makers).sort()
if (!logins.length) throw Error('No makers in the built catalogue')
const output = {}
const bios = {}
const locations = {}
const names = {}
const companies = {}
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
    ' } fragment Profile on RepositoryOwner { login ... on User {name twitterUsername websiteUrl bio location company hasSponsorsListing socialAccounts(first: 10) {nodes {url}}} ... on Organization {name twitterUsername websiteUrl description location hasSponsorsListing} }'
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
    const name = makerName(profile)
    if (name) names[login] = name
    const location = makerLocation(profile)
    if (location) locations[login] = location
    const links = makerLinks(profile)
    if (Object.keys(links).length) output[login] = links
    const company = makerCompany(profile)
    if (company) companies[login] = company
  })
  if (i % 750 === 0) console.log(i + batch.length, 'of', logins.length)
}
console.log({
  total: logins.length,
  missing,
  withNames: Object.keys(names).length,
  withBios: Object.keys(bios).length,
  withLocations: Object.keys(locations).length,
  withCompanies: Object.keys(companies).length,
  withLinkedin: Object.values(output).filter((links) => links.linkedin).length,
  withSponsors: Object.values(output).filter((links) => links.sponsor).length,
  withX: Object.values(output).filter((links) => links.x).length,
  withWebsite: Object.values(output).filter((links) => links.website).length,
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
writeFileSync(
  'src/data/maker-names.json',
  JSON.stringify(names, null, 2) + '\n',
)
writeFileSync(
  'src/data/maker-companies.json',
  JSON.stringify(companies, null, 2) + '\n',
)
// The theme directory's script carries its makers' names, so only theirs.
writeFileSync(
  'src/data/theme-maker-names.json',
  JSON.stringify(
    Object.fromEntries(
      Object.entries(names).filter(([login]) => makers[login].themes.length),
    ),
    null,
    2,
  ) + '\n',
)
