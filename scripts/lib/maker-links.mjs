// GitHub's website field sometimes points to another social or donation profile.
const otherProfiles = new Set([
  'github.com',
  'linkedin.com',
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
])

// Accept website fields entered without a scheme. Keep account links separate.
export function makerLinks({ twitterUsername, websiteUrl }) {
  const links = {}
  if (twitterUsername && /^\w{1,15}$/.test(twitterUsername))
    links.x = twitterUsername
  const site = websiteUrl?.trim()
  if (!site || /[\s\\]/.test(site)) return links
  let url
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(site) ? site : 'https://' + site)
  } catch {
    return links
  }
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    !url.hostname.includes('.')
  )
    return links
  const host = url.hostname.replace(/^www\./, '')
  if (['x.com', 'twitter.com', 'mobile.twitter.com'].includes(host)) {
    const handle = /^\/(\w{1,15})\/?$/.exec(url.pathname)?.[1]
    if (handle && !/^(home|intent|i|search|share|explore)$/i.test(handle))
      links.x ??= handle
  } else if (!otherProfiles.has(host) && !host.endsWith('.linkedin.com')) {
    links.website = url.href
  }
  return links
}

const street =
  /\b(road|rd|street|st|avenue|ave|lane|boulevard|blvd|drive|calle|rua)\b/i

// The name on their profile, if it has one that isn't just the login. One with
// no letter or digit in it, an address or a paragraph isn't used as a name.
export function makerName({ login, name }) {
  const own = name?.replace(/\s+/g, ' ').trim()
  if (!own || own === login || own.length > 40) return undefined
  return /[\p{L}\p{N}]/u.test(own) && !/@\S|:\/\//.test(own) ? own : undefined
}

// Kept in the maker's own words, jokes included. A street address isn't
// repeated, though they gave it, nor is an account's key.
export function makerLocation({ location }) {
  const place = location?.trim()
  if (!place || (/\d/.test(place) && street.test(place))) return undefined
  return /\S{40}/.test(place) ? undefined : place
}
