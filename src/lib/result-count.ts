import { number } from '@/i18n/format'
import { t } from '@/i18n/site'

export function resultCount(count: number) {
  return (count === 1 ? t('{n} result') : t('{n} results')).replace(
    '{n}',
    number(count),
  )
}
