import { memo } from 'react'
import type { ReactNode, SVGProps } from 'react'
import { DirectoryTile } from '@/components/DirectoryTile'
import { PixelLabel } from '@/components/PixelLabel'
import { ConsoleIcon, CopyIcon, VerifiedIcon } from '@/components/icons'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { t } from '@/i18n/site'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { DirectoryEntry } from '@/lib/plugin-catalogue'
import { MakerAvatar, makerLinkClass } from '@/components/makers/MakerAvatar'
import { makerHref } from '@/lib/makers'
import { useImageFailed } from '@/lib/use-image-failed'
import { cn } from '@/lib/utils'

/** The marketplace's accent names, in the theme's own colours. */
export const accentText: Record<string, string> = {
  violet: 'text-tn-purple',
  cyan: 'text-tn-cyan',
  lime: 'text-brand',
  rose: 'text-tn-red',
  coral: 'text-tn-orange',
  amber: 'text-tn-yellow',
}

/** A plugin's picture, or its initials in its accent where it has none or it
 *  doesn't load. */
export function PluginThumb({
  plugin,
  className,
}: {
  plugin: Pick<DirectoryEntry, 'thumb' | 'accent' | 'initials' | 'name'>
  className?: string
}) {
  const initials =
    plugin.initials ||
    Array.from(plugin.name).slice(0, 2).join('').toUpperCase()
  const [failed, picture] = useImageFailed(plugin.thumb)
  return (
    <div
      className={cn(
        'relative aspect-video overflow-hidden bg-bg-deep',
        className,
      )}
    >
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

/** One of a plugin's marks: what it says is in the site's tooltip, as the
 *  navbar's icons have it, and there for a screen reader. */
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

/** The marks a plugin earns, after its name wherever it's listed and on its
 *  own page: verified by the marketplace, and installed with one command.
 *  Nothing if it has neither. */
export function PluginMarks({
  plugin,
  href,
  iconClass = 'size-4',
}: {
  plugin: Pick<DirectoryEntry, 'verified' | 'installable'>
  /** On a card, where the card leads: they're over its link, so they go
   *  there too. */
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

// The counts' marks, from the Central Icon System's square set (filled, radius 0):
// IconEyeOpen and IconHeart; copies use the shared CopyIcon.
function EyeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M2 11.9999C6.82745 2.33329 17.1725 2.3334 22 12C17.1725 21.6666 6.82745 21.6665 2 11.9999Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M15.25 12C15.25 13.7949 13.7949 15.25 12 15.25C10.2051 15.25 8.75 13.7949 8.75 12C8.75 10.2051 10.2051 8.75 12 8.75C13.7949 8.75 15.25 10.2051 15.25 12Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function HeartIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M21.25 9.9375C21.25 15.8672 12.7708 20.25 12 20.25C11.2292 20.25 2.75 15.8672 2.75 9.9375C2.75 5.8125 5.31944 3.75 7.88889 3.75C10.4583 3.75 12 5.29688 12 5.29688C12 5.29688 13.5417 3.75 16.1111 3.75C18.6806 3.75 21.25 5.8125 21.25 9.9375Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

/** The marketplace's counts for a plugin, in its order: views of its page,
 *  copies of its command, and hearts. Each is an icon and a number, named
 *  for a screen reader and on hover. */
export const STATS = [
  ['views', t('Views'), EyeIcon],
  ['copies', t('Copies'), CopyIcon],
  ['hearts', t('Hearts'), HeartIcon],
] as const

/** Who made a plugin, with their GitHub picture, a link to their maker's
 *  page, by their username as everywhere they're credited: not every maker
 *  has given a name. A built-in plugin's is Omarchy, with no page. */
function Author({ plugin }: { plugin: DirectoryEntry }) {
  if (plugin.builtIn || !plugin.author)
    return <span className="truncate">{plugin.author}</span>
  return (
    <a href={makerHref(plugin.author)} className={makerLinkClass}>
      <MakerAvatar login={plugin.author} size={16} />
      <span className="truncate">{plugin.author}</span>
    </a>
  )
}

/** A plugin's card (DirectoryTile). */
export const PluginTile = memo(function PluginTile({
  plugin,
  profile = false,
}: {
  plugin: DirectoryEntry
  /** On its maker's own page. */
  profile?: boolean
}) {
  return (
    <DirectoryTile
      href={pluginHref(plugin)}
      name={plugin.name}
      marks={<PluginMarks plugin={plugin} href={pluginHref(plugin)} />}
      stars={plugin.stars}
      picture={<PluginThumb plugin={plugin} className="w-full" />}
      maker={profile ? null : <Author plugin={plugin} />}
      about={plugin.description}
      profile={profile}
    />
  )
})
