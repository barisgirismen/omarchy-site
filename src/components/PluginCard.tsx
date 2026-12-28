import { t } from '@/i18n/site'
import { number } from '@/i18n/format'
import { StarIcon, VerifiedIcon } from '@/components/icons'
import { accentText } from '@/components/PluginTile'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginEntry } from '@/lib/plugin-catalogue'
import { cn } from '@/lib/utils'

export function PluginCard({ plugin }: { plugin: PluginEntry }) {
  return (
    <article className="ring-elevation ring-elevation-hover group relative flex flex-col overflow-hidden rounded-xl bg-surface">
      <div className="relative aspect-video w-full overflow-hidden bg-bg-deep">
        {plugin.thumb ? (
          <img
            src={plugin.thumb}
            alt=""
            loading="lazy"
            decoding="async"
            width={720}
            height={405}
            className="img-outlined size-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className={cn(
              'flex size-full items-center justify-center font-mono text-3xl font-semibold',
              accentText[plugin.accent ?? ''] ?? 'text-text-muted',
            )}
          >
            {plugin.initials ?? plugin.name.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-center gap-1.5">
          <h3 className="min-w-0 truncate text-sm font-medium text-text">
            <a href={pluginHref(plugin)} className="focus-visible:outline-none">
              {/* Stretched link: the whole card is the hit area */}
              <span className="absolute inset-0" aria-hidden="true" />
              {plugin.name}
            </a>
          </h3>
          {plugin.verified ? (
            <VerifiedIcon
              className="size-4 shrink-0 text-brand"
              aria-hidden={false}
              aria-label={t('Verified plugin')}
              role="img"
            />
          ) : null}
          <span className="ml-auto flex shrink-0 items-center gap-2.5 font-mono text-xs text-text-muted tabular-nums">
            {plugin.stars > 0 ? (
              <span className="flex items-center gap-1">
                <StarIcon className="size-3" />
                {number(plugin.stars)}
                <span className="sr-only">{t('stars')}</span>
              </span>
            ) : null}
          </span>
        </div>
        <p className="line-clamp-2 text-[13px] leading-relaxed text-text-secondary [text-wrap:pretty]">
          {t(plugin.description)}
        </p>
        <p className="mt-auto pt-1.5 font-mono text-xs text-text-muted">
          {plugin.author ?? 'unknown'} - {plugin.category}
        </p>
      </div>

      {/* Inset the focus ring to keep it inside the card clip. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl group-has-[a:focus-visible]:-outline-offset-2 group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:outline-ring"
      />
    </article>
  )
}
