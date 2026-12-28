// What a maker's page takes from their public GitHub profile.

// Sites that hold a profile rather than being one's own. Someone's own site
// comes first, but one of these is still where they send you.
const otherProfiles = new Set([
  'github.com',
  't.me',
  'youtube.com',
  'youtu.be',
  'instagram.com',
  'facebook.com',
  'twitch.tv',
  'bsky.app',
  'threads.net',
  'gitlab.com',
  'buymeacoffee.com',
  'ko-fi.com',
  'boosty.to',
  'linktr.ee',
  'lnk.bio',
  'zil.ink',
  'tinyurl.com',
  'leetcode.com',
  'quora.com',
  'nexusmods.com',
  'udemy.com',
  'reddit.com',
  'medium.com',
  'patreon.com',
  'artstation.com',
  'codewars.com',
  'mastodon.social',
  'about.me',
])

// A web address as given, with or without its scheme, if it's a safe one.
function address(text) {
  const site = text?.trim()
  if (!site || /[\s\\]/.test(site)) return null
  let url
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(site) ? site : 'https://' + site)
  } catch {
    return null
  }
  return ['https:', 'http:'].includes(url.protocol) &&
    !url.username &&
    !url.password &&
    url.hostname.includes('.')
    ? url
    : null
}
// A link that is a phone number.
const phoneLink = /^https?:\/\/(wa\.me|api\.whatsapp\.com|t\.me\/\+\d)/i
const hostOf = (url) => url.hostname.replace(/^(www|m)\./, '')
const isX = (host) =>
  ['x.com', 'twitter.com', 'mobile.twitter.com'].includes(host)

// A person's or a company's page on LinkedIn, as its path: "in/name".
function linkedinPage(url) {
  const [, kind, name] = /^\/(in|company)\/([^/]+)/.exec(url.pathname) ?? []
  try {
    return name && decodeURIComponent(name).trim() ? `${kind}/${name}` : null
  } catch {
    return null
  }
}

// Their X and LinkedIn accounts, whether they take sponsors, and their website:
// the profile's website field, or else one of the other links on it, which is
// where many put it.
function makerLinks({
  login,
  twitterUsername,
  websiteUrl,
  socialAccounts,
  hasSponsorsListing,
}) {
  const links = {}
  if (twitterUsername && /^\w{1,15}$/.test(twitterUsername))
    links.x = twitterUsername
  const sites = []
  for (const text of [
    websiteUrl,
    ...(socialAccounts?.nodes ?? []).map((account) => account.url),
  ]) {
    const url = address(text)
    if (!url || phoneLink.test(url.href)) continue
    const host = hostOf(url)
    if (isX(host)) {
      const handle = /^\/(\w{1,15})\/?$/.exec(url.pathname)?.[1]
      if (handle && !/^(home|intent|i|search|share|explore)$/i.test(handle))
        links.x ??= handle
    } else if (/(^|\.)linkedin\.com$/.test(host)) {
      const page = linkedinPage(url)
      if (page) links.linkedin ??= page
    } else if (
      // The GitHub profile this came from is linked already.
      host !== 'github.com' ||
      !new RegExp(`^/${login}/?$`, 'i').test(url.pathname)
    )
      sites.push(url)
  }
  const own = (url) => !otherProfiles.has(hostOf(url))
  const site = sites.find(own) ?? sites[0]
  if (site) links.website = site.href
  if (hasSponsorsListing) links.sponsor = true
  return links
}

// An email address (not a Mastodon handle, @name@server) or a phone number,
// with the label before it. Nine to fifteen digits are taken as a phone number.
const contact =
  /\s*(?:\b(?:contact|e-?mail|phone|tel|whats ?app)\s*:\s*)?(?:(?<![\w@.])[\w.+-]+(?:@|\s?[[(]at[\])]\s?)[\w-]+(?:\.[\w-]+)+|(?<![\w.])\+?\(?\d(?:[\s().-]*\d){8,14}(?!\w))/gi
const withoutContact = (text) => text.replace(contact, '').trim()
const hasContact = (text) => withoutContact(text) !== text

const street =
  /\b(road|rd|street|st|avenue|ave|lane|boulevard|blvd|drive|calle|rua)\b/i

// The name on their profile, if it has one that isn't just the login. One with
// no letter or digit in it, an address or a paragraph isn't used as a name.
function makerName({ login, name }) {
  const own = name?.replace(/\s+/g, ' ').trim()
  if (!own || own === login || own.length > 40) return undefined
  return /[\p{L}\p{N}]/u.test(own) && !/@\S|:\/\//.test(own) && !hasContact(own)
    ? own
    : undefined
}

// Their bio, or an organization's description, in their own words, less any
// email address or phone number, though they gave it.
function makerBio({ bio, description }) {
  return withoutContact(bio ?? description ?? '') || undefined
}

// Kept in the maker's own words, jokes included. A street address isn't
// repeated, though they gave it, nor is an account's key.
function makerLocation({ location }) {
  const place = location?.trim()
  if (!place || (/\d/.test(place) && street.test(place))) return undefined
  return /\S{40}/.test(place) || hasContact(place) ? undefined : place
}

// Where they work, as they say it, unless it's a paragraph, an address or a
// long number.
function makerCompany({ company }) {
  const place = company?.replace(/\s+/g, ' ').trim()
  if (!place || place.length > 60 || !/[\p{L}\p{N}]/u.test(place))
    return undefined
  return /\S@\S|:\/\/|\d{7}/.test(place) || hasContact(place)
    ? undefined
    : place
}

/** A profile as src/data/makers.json keeps it: only what it gives. */
export function makerProfile(profile) {
  const links = makerLinks(profile)
  return Object.fromEntries(
    Object.entries({
      name: makerName(profile),
      bio: makerBio(profile),
      location: makerLocation(profile),
      company: makerCompany(profile),
      links: Object.keys(links).length ? links : undefined,
    }).filter(([, value]) => value),
  )
}
