import type { ComponentProps } from 'react'
import { DirectoryNav, DirectoryPhoneNav } from '@/components/DirectoryNav'
import type { DirectoryItem } from '@/components/DirectoryNav'
import { t } from '@/i18n/site'
import type { PluginCounts } from '@/astro/plugins-data'
import { BUILT_IN, CATEGORIES, categorySlug } from '@/lib/plugin-catalogue'

/** The marketplace's categories, as the site names them. */
const LABELS: Record<string, string> = {
  Widgets: t('Widgets'),
  Productivity: t('Productivity'),
  System: t('System'),
  Hardware: t('Hardware'),
  Desktop: t('Desktop'),
  Appearance: t('Appearance'),
  'Developer Tools': t('Developer tools'),
  Kids: t('Kids'),
  Other: t('Other'),
}
export const categoryLabel = (category: string) => LABELS[category] ?? category

export const listingHref = (category: string | null) =>
  category ? `/plugins/?category=${encodeURIComponent(category)}` : '/plugins/'

/** The key of every community plugin; the others' are their address's. */
export const ALL = 'all'

export const pluginItems = (counts: PluginCounts): DirectoryItem[] => [
  {
    key: ALL,
    label: t('All plugins'),
    href: listingHref(null),
    count: counts[ALL],
  },
  ...CATEGORIES.map((category) => ({ category, key: categorySlug(category) }))
    .filter(({ key }) => counts[key])
    .map(({ category, key }) => ({
      key,
      label: categoryLabel(category),
      href: listingHref(key),
      count: counts[key],
    })),
  {
    key: BUILT_IN,
    label: t('Built into Omarchy'),
    href: listingHref(BUILT_IN),
    count: counts[BUILT_IN],
    divided: true,
  },
  {
    key: 'publish',
    label: t('Publish a plugin'),
    href: '/plugins/publish/',
    divided: true,
  },
]

type Props<T extends typeof DirectoryNav | typeof DirectoryPhoneNav> = Omit<
  ComponentProps<T>,
  'items' | 'label'
> & { counts: PluginCounts }

export const PluginsNav = ({
  counts,
  ...props
}: Props<typeof DirectoryNav>) => (
  <DirectoryNav label={t('Plugins')} items={pluginItems(counts)} {...props} />
)

export const PluginsPhoneNav = ({
  counts,
  ...props
}: Props<typeof DirectoryPhoneNav>) => (
  <DirectoryPhoneNav
    label={t('Plugins')}
    items={pluginItems(counts)}
    {...props}
  />
)
