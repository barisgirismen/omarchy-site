import { t } from '../i18n/site.ts'
import { searchTerms } from './search.ts'

export type Page = {
  label: string
  href: string
  section?: string
  alias?: string
}

const community = t('Community')
const foundation = t('Foundation')
const project = t('Project')

const pages: Page[] = [
  { label: t('Home'), href: '/' },
  { label: t('Manual'), href: '/manual/' },
  { label: t('News'), href: '/news/' },
  { label: t('Plugins'), href: '/plugins/' },
  { label: t('Themes'), href: '/themes/' },
  { label: 'GitHub', href: 'https://github.com/omacom/omarchy' },
  { label: t('Install'), href: '/#install' },
  {
    label: 'Discord',
    href: 'https://discord.gg/tXFUdasqhY',
    section: community,
  },
  { label: 'X', href: 'https://x.com/omarchy', section: community },
  { label: t('Meetups'), href: '/meetups/', section: community },
  { label: t('Teams'), href: '/teams/', section: community },
  { label: t('Makers'), href: '/makers/', section: community },
  { label: t('Workstations'), href: '/workstations/', section: community },
  { label: t('Doctrine'), href: '/doctrine/', section: community },
  {
    label: t('About'),
    alias: foundation,
    href: '/foundation/',
    section: foundation,
  },
  { label: t('Staff'), href: '/staff/', section: foundation },
  { label: t('Patrons'), href: '/patrons/', section: foundation },
  { label: t('Sponsorships'), href: '/sponsorships/', section: foundation },
  { label: 'AIR', href: '/air/', section: foundation },
  { label: t('Security'), href: '/security/', section: project },
  { label: t('Brand'), href: '/brand/', section: project },
  {
    label: t('Merch'),
    href: 'https://supply.37signals.com/collections/omarchy',
    section: project,
  },
]

export function searchPages(query: string) {
  const terms = searchTerms(query)
  if (!terms.length) return []
  return pages.filter(({ label, alias }) =>
    terms.every(({ fold, term }) =>
      fold(alias ? `${label} ${alias}` : label).includes(term),
    ),
  )
}
