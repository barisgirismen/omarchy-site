import { t } from '@/i18n/site'
import work from '@/data/foundation-work.json'
import { TeamClusters } from '@/components/TeamClusters'

const groups = [
  {
    id: 'staff',
    name: t('Staff'),
    description: t('Full-time Omacom Foundation employees'),
    members: work.staff,
  },
  {
    id: 'sponsorships',
    name: t('Sponsorships'),
    description: t('Funding the projects Omarchy is built on'),
    members: work.sponsorships,
  },
  {
    id: 'residents',
    name: t('Artists in Residence'),
    description: t('$2,500/month for six months'),
    members: work.residents,
  },
]

/**
 * Where the patrons' money goes, drawn like the teams and the patrons
 * above it: the Omacom Foundation's staff, the projects it sponsors, and
 * its artists in residence. The patrons are the money in; this is the
 * money out. src/data/foundation-work.json holds the faces, mirroring the
 * /staff/, /sponsorships/ and /air/ pages; a sponsored project's face is a
 * tile in /assets/images/sponsorships/, drawn like the corporate patrons'.
 */
export function FoundationWork() {
  return (
    <TeamClusters groups={groups} className="lg:grid-cols-[repeat(3,auto)]" />
  )
}
