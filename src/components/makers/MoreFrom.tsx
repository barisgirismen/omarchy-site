import { directoryGridClass } from '@/components/DirectoryToolbar'
import { ManualHeading } from '@/components/ManualLayout'
import { ThemeTile } from '@/components/ThemeTile'
import { PluginTile } from '@/components/plugins/PluginRow'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { makerHref } from '@/lib/makers'
import type { MoreWork } from '@/lib/makers'
import { cn } from '@/lib/utils'

export const moreFromLabel = (login: string) =>
  t('More from {maker}').replace('{maker}', login)

/** The rest of what a theme's or a plugin's maker has made, on its page: their
 *  most starred, a row of them, and how many there are in all, which leads to
 *  the maker's page. */
export function MoreFrom({ more }: { more: MoreWork }) {
  const { login, themes, plugins, counts } = more
  const made = [
    [counts.plugins, t('plugin'), t('plugins')] as const,
    [counts.themes, t('theme'), t('themes')] as const,
  ]
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => `${number(count)} ${count === 1 ? one : many}`)
    .join(' · ')
  return (
    <section aria-labelledby="more" className="@container">
      <div className="prose mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5 [&>h2]:mx-0! [&>h2]:mb-0! [&>h2]:max-w-none!">
        <ManualHeading id="more">{moreFromLabel(login)}</ManualHeading>
        <a
          href={makerHref(login)}
          className="relative font-mono text-[13px] font-normal! before:absolute before:-inset-x-2 before:-inset-y-3 text-text-secondary! decoration-border-strong! underline-offset-4! transition-colors duration-150 ease-out hover:text-text! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {made}
        </a>
      </div>
      {/* One row: where there's only room for two, the third is left out. */}
      <ul
        className={cn(
          directoryGridClass,
          '@max-[760px]:[&>li:nth-child(3)]:hidden',
        )}
      >
        {plugins.map((plugin) => (
          <li key={plugin.id}>
            <PluginTile plugin={plugin} profile />
          </li>
        ))}
        {themes.map((theme) => (
          <li key={theme.slug}>
            <ThemeTile theme={theme} showAuthor={false} />
          </li>
        ))}
      </ul>
    </section>
  )
}
