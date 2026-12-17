import {
  PHONE_PICKER_CURRENT,
  PHONE_PICKER_LINK,
  PhoneSectionPicker,
} from '@/components/ManualLayout'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import {
  followListing,
  navItems,
  useActiveItem,
} from '@/components/plugins/PluginsNav'
import type { PluginNav } from '@/astro/plugins-data'
import { cn } from '@/lib/utils'

/**
 * The plugin pages' collections on a phone, in the manual's own chapter
 * picker (ManualLayout.tsx), so the two change together. It's named after
 * the collection you're in. A pick on the directory itself swaps the list
 * in place, so the picker closes behind it.
 */
export function PluginsPhoneNav({
  nav,
  active,
}: {
  nav: PluginNav
  active: { key: string; current: boolean } | null
}) {
  const marked = useActiveItem(active)
  const items = navItems(nav)
  const current = items.find((item) => item.key === marked?.key)
  return (
    <PhoneSectionPicker label={current?.label ?? t('Plugins')}>
      {items.map((item) => {
        const on = marked?.key === item.key
        return (
          <li
            key={item.key}
            className={
              item.divided
                ? 'mt-2 border-t border-border-subtle pt-2'
                : undefined
            }
          >
            <a
              href={item.href}
              aria-current={on && marked?.current ? 'page' : undefined}
              onClick={(event) => {
                followListing(event)
                if (event.defaultPrevented)
                  event.currentTarget
                    .closest('details')
                    ?.removeAttribute('open')
              }}
              className={cn(
                PHONE_PICKER_LINK,
                'flex items-baseline gap-3',
                on && PHONE_PICKER_CURRENT,
              )}
            >
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.count !== undefined ? (
                <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
                  {number(item.count)}
                </span>
              ) : null}
            </a>
          </li>
        )
      })}
    </PhoneSectionPicker>
  )
}
