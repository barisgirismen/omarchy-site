import { memo } from 'react'
import type { ReactNode } from 'react'
import { DirectoryTile } from '@/components/DirectoryTile'
import { MakerLink } from '@/components/MakerAvatar'
import { PixelLabel } from '@/components/PixelLabel'
import { ConsoleIcon, VerifiedIcon } from '@/components/icons'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { t } from '@/i18n/site'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginCard } from '@/lib/plugin-catalogue'
import { useImageFailed } from '@/lib/use-image-failed'
import { cn } from '@/lib/utils'

/** The marketplace's accents, in the theme's own colors. */
export const accentText: Record<string, string> = {
  violet: 'text-tn-purple',
  cyan: 'text-tn-cyan',
  lime: 'text-brand',
  rose: 'text-tn-red',
  coral: 'text-tn-orange',
  amber: 'text-tn-yellow',
}

/** A plugin's picture, or its initials where there's none or it won't load. */
function PluginThumb({ plugin }: { plugin: PluginCard }) {
  const initials =
    plugin.initials ||
    Array.from(plugin.name).slice(0, 2).join('').toUpperCase()
  const [failed, picture] = useImageFailed(plugin.thumb)
  return (
    <div className="relative aspect-video w-full overflow-hidden bg-bg-deep">
      {plugin.thumb && !failed ? (
        <img
          {...picture}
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
            'img-outlined flex size-full items-center justify-center bg-[linear-gradient(90deg,var(--grid-ink)_1px,transparent_1px),linear-gradient(var(--grid-ink)_1px,transparent_1px)] bg-size-[12px_12px] bg-center font-mono text-lg font-semibold [--grid-ink:color-mix(in_srgb,var(--t-text)_4%,transparent)]',
            accentText[plugin.accent ?? ''] ?? 'text-text-muted',
          )}
        >
          {/^[A-Z0-9]{1,3}$/i.test(initials) ? (
            <PixelLabel
              text={initials}
              className="h-[30%] w-auto [mask-image:linear-gradient(black_20%,rgb(0_0_0/40%))]"
            />
          ) : (
            initials
          )}
        </div>
      )}
    </div>
  )
}

function Mark({
  label,
  href,
  className,
  children,
}: {
  label: string
  href?: string
  className: string
  children: ReactNode
}) {
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            href ? <a href={href} tabIndex={-1} aria-hidden="true" /> : <span />
          }
          className={cn('block', className)}
        >
          {children}
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
      <span className="sr-only">{label}</span>
    </>
  )
}

/** Whether a plugin is verified and installs with one command. */
export function PluginMarks({
  plugin,
  href,
  iconClass = 'size-4',
}: {
  plugin: Pick<PluginCard, 'verified' | 'installable'>
  /** They're over a card's link, so they go where it goes. */
  href?: string
  iconClass?: string
}) {
  if (!plugin.verified && !plugin.installable) return null
  return (
    <span className="relative inline-flex shrink-0 items-center gap-1">
      <TooltipProvider delay={300}>
        {plugin.verified ? (
          <Mark label={t('Verified')} href={href} className="text-brand">
            <VerifiedIcon className={iconClass} />
          </Mark>
        ) : null}
        {plugin.installable ? (
          <Mark
            label={t('One-command install')}
            href={href}
            className="text-text-secondary"
          >
            <ConsoleIcon className={iconClass} />
          </Mark>
        ) : null}
      </TooltipProvider>
    </span>
  )
}

/** A plugin's card. */
export const PluginTile = memo(function PluginTile({
  plugin,
  profile = false,
}: {
  plugin: PluginCard
  /** Beside others by its maker. */
  profile?: boolean
}) {
  const href = pluginHref(plugin)
  return (
    <DirectoryTile
      href={href}
      name={plugin.name}
      marks={<PluginMarks plugin={plugin} href={href} />}
      stars={plugin.stars}
      picture={<PluginThumb plugin={plugin} />}
      maker={
        profile ? null : plugin.builtIn || !plugin.author ? (
          <span className="truncate">{plugin.author}</span>
        ) : (
          <MakerLink login={plugin.author} />
        )
      }
      about={plugin.description}
    />
  )
})
