import test from 'node:test'
import assert from 'node:assert/strict'
import { makerProfile } from './maker-profile.mjs'

const makerLinks = (profile) => makerProfile(profile).links ?? {}
const makerBio = (profile) => makerProfile(profile).bio
const makerLocation = (profile) => makerProfile(profile).location
const makerCompany = (profile) => makerProfile(profile).company
const makerName = (profile) => makerProfile(profile).name

test('include only the links supplied on a maker profile', () => {
  assert.deepEqual(makerLinks({}), {})
  assert.deepEqual(
    makerLinks({
      twitterUsername: 'name_x',
      websiteUrl: ' me.example/about/ ',
    }),
    { x: 'name_x', website: 'https://me.example/about/' },
  )
  assert.deepEqual(makerLinks({ twitterUsername: 'name_x' }), { x: 'name_x' })
  assert.deepEqual(makerLinks({ websiteUrl: 'https://me.example' }), {
    website: 'https://me.example/',
  })
})

test('avoid duplicate accounts and prefer the explicit X handle', () => {
  assert.deepEqual(
    makerLinks({ login: 'user', websiteUrl: 'https://github.com/User/' }),
    {},
  )
  assert.deepEqual(makerLinks({ websiteUrl: 'twitter.com/maker/' }), {
    x: 'maker',
  })
  assert.deepEqual(
    makerLinks({ twitterUsername: 'maker', websiteUrl: 'https://x.com/other' }),
    { x: 'maker' },
  )
  assert.deepEqual(makerLinks({ websiteUrl: 'https://x.com/intent/tweet' }), {})
})

test('exclude malformed handles and unsafe website fields', () => {
  for (const websiteUrl of [
    'javascript:alert(1)',
    'data:text/html,hi',
    'https://me.example@phishing.example',
    'ftp://foo.example',
    'just text',
    'https://',
    'mailto:a@b.example',
  ]) {
    assert.deepEqual(makerLinks({ websiteUrl, twitterUsername: 'bad/url' }), {})
  }
})

test('keep a location as given, but never a street address or a key', () => {
  assert.equal(makerLocation({ location: ' St. Louis, MO ' }), 'St. Louis, MO')
  assert.equal(makerLocation({ location: '127.0.0.1' }), '127.0.0.1')
  assert.equal(
    makerLocation({ location: '12 Example Road, London' }),
    undefined,
  )
  assert.equal(
    makerLocation({ location: `nostr:${'a'.repeat(60)}` }),
    undefined,
  )
  assert.equal(makerLocation({ location: ' ' }), undefined)
  assert.equal(makerLocation({}), undefined)
})

test('take the name a profile gives, but not the login again or no name', () => {
  const login = 'dhh'
  assert.equal(
    makerName({ login, name: ' David  Heinemeier Hansson ' }),
    'David Heinemeier Hansson',
  )
  for (const name of [null, '', 'dhh', '...', 'me@example.com', 'x'.repeat(41)])
    assert.equal(makerName({ login, name }), undefined)
  assert.equal(makerName({ login, name: '墨塵' }), '墨塵')
})

test('find a website wherever the profile gives it, their own site first', () => {
  const accounts = (...urls) => ({ nodes: urls.map((url) => ({ url })) })
  assert.deepEqual(
    makerLinks({ websiteUrl: 'https://www.youtube.com/maker' }),
    { website: 'https://www.youtube.com/maker' },
  )
  assert.deepEqual(
    makerLinks({
      websiteUrl: '',
      socialAccounts: accounts('https://me.example/', 'https://x.com/maker'),
    }),
    { website: 'https://me.example/', x: 'maker' },
  )
  assert.deepEqual(
    makerLinks({
      websiteUrl: 'https://linkedin.com/in/maker',
      socialAccounts: accounts(
        'https://youtube.com/@maker',
        'https://me.example',
      ),
    }),
    { website: 'https://me.example/', linkedin: 'in/maker' },
  )
})

test('keep LinkedIn apart from the website, and note who takes sponsors', () => {
  assert.deepEqual(
    makerLinks({
      websiteUrl: 'https://tr.linkedin.com/in/maker-123/?trk=x',
      hasSponsorsListing: true,
    }),
    { linkedin: 'in/maker-123', sponsor: true },
  )
  assert.deepEqual(makerLinks({ websiteUrl: 'https://linkedin.com/feed' }), {})
  assert.deepEqual(makerLinks({ hasSponsorsListing: false }), {})
})

test('take a company as given, but no address or paragraph', () => {
  assert.equal(makerCompany({ company: ' @37signals ' }), '@37signals')
  for (const company of [null, ' ', '-', 'me@work.example', 'x'.repeat(61)])
    assert.equal(makerCompany({ company }), undefined)
})

test('never repeat an email address or a phone number', () => {
  for (const [bio, kept] of [
    ['me@mail.example', undefined],
    ['Contact: first.last+x@mail.example', undefined],
    ['me [at] mail.example', undefined],
    ['Writes shaders.\r\nWhatsApp: +1 (555) 010-0123', 'Writes shaders.'],
    ['Call 555.010.0123 or email: me@mail.example!', 'Call or!'],
    // A Mastodon handle, a workplace, a binary joke and a PGP key stay.
    ['@me@social.example, at @37signals', '@me@social.example, at @37signals'],
    ['01001000 01101001', '01001000 01101001'],
    ['PGP C3B3 1234 5678', 'PGP C3B3 1234 5678'],
  ])
    assert.equal(makerBio({ bio }), kept)
  assert.equal(makerBio({ description: ' Themes. ' }), 'Themes.')
  assert.equal(makerBio({}), undefined)
  assert.equal(makerCompany({ company: 'Acme (12345678)' }), undefined)
  assert.equal(makerLocation({ location: 'Oslo, +47 555 01 234' }), undefined)
  assert.equal(makerName({ login: 'me', name: 'Me 555 010 0123' }), undefined)
  for (const websiteUrl of [
    'mailto:me@mail.example',
    'tel:+15550100123',
    'https://wa.me/15550100123',
    'https://t.me/+15550100123',
  ])
    assert.deepEqual(makerLinks({ websiteUrl }), {})
})
