import type { ComponentProps } from 'react'
import { DirectoryNav, DirectoryPhoneNav } from '@/components/DirectoryNav'
import type { DirectoryItem } from '@/components/DirectoryNav'
import { t } from '@/i18n/site'
import { COLLECTIONS, directoryHref } from '@/lib/theme-directory'
import type { Collection, Hue, Mode } from '@/lib/theme-directory'

export const hueLabel = (hue: Hue) =>
  ({
    red: t('Red'),
    orange: t('Orange'),
    yellow: t('Yellow'),
    green: t('Green'),
    teal: t('Teal'),
    blue: t('Blue'),
    purple: t('Purple'),
    pink: t('Pink'),
    white: t('White'),
    gray: t('Gray'),
    black: t('Black'),
  })[hue]

export const modeLabel = (mode: Mode) =>
  mode === 'dark' ? t('Dark') : t('Light')

export const collectionTitle = (collection: Collection) =>
  ({
    all: t('All themes'),
    featured: t('Featured'),
    stock: t('Ships with Omarchy'),
    new: t('New this month'),
  })[collection]

type Counts = Record<Collection, number>

export const themeItems = (counts: Counts): DirectoryItem[] => [
  ...COLLECTIONS.map((key) => ({
    key,
    label: collectionTitle(key),
    href: directoryHref({ collection: key }),
    count: counts[key],
  })),
  {
    key: 'publish',
    label: t('Publish a theme'),
    href: '/themes/publish/',
    divided: true,
  },
]

type Props<T extends typeof DirectoryNav | typeof DirectoryPhoneNav> = Omit<
  ComponentProps<T>,
  'items' | 'label'
> & { counts: Counts }

export const ThemesNav = ({ counts, ...props }: Props<typeof DirectoryNav>) => (
  <DirectoryNav label={t('Themes')} items={themeItems(counts)} {...props} />
)

export const ThemesPhoneNav = ({
  counts,
  ...props
}: Props<typeof DirectoryPhoneNav>) => (
  <DirectoryPhoneNav
    label={t('Themes')}
    items={themeItems(counts)}
    {...props}
  />
)
