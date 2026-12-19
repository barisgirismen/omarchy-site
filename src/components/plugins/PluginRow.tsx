import type { SVGProps } from 'react'
import { MetaLine } from '@/components/DirectoryToolbar'
import { ConsoleIcon, CopyIcon, VerifiedIcon } from '@/components/icons'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginEntry } from '@/lib/plugin-catalogue'
import { MakerAvatar, makerLinkClass } from '@/components/makers/MakerAvatar'
import { makerHref, pluginMaker } from '@/lib/makers'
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

/** A plugin's picture, or its initials in its accent where it has none. */
export function PluginThumb({
  plugin,
  className,
}: {
  plugin: Pick<PluginEntry, 'thumb' | 'accent' | 'initials' | 'name'>
  className?: string
}) {
  return (
    <div
      className={cn(
        'relative aspect-video overflow-hidden bg-bg-deep',
        className,
      )}
    >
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
            'img-outlined flex size-full items-center justify-center font-mono text-lg font-semibold',
            accentText[plugin.accent ?? ''] ?? 'text-text-muted',
          )}
        >
          {plugin.initials ?? plugin.name.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  )
}

/** The marks a plugin earns: verified by the marketplace, and installed
 *  with one command. A plugin without either has neither mark. The icon
 *  is spaced by its own margin, not a gap: in a MetaLine the separating
 *  dot is part of the item, and a gap would push the icon off the line's
 *  edge whenever the mark starts a line. */
export function VerifiedMark() {
  return (
    <span className="flex items-center text-brand">
      <VerifiedIcon className="me-1 size-3.5 shrink-0" />
      {t('Verified')}
    </span>
  )
}

export function InstallMark() {
  return (
    <span className="flex items-center text-text-secondary">
      <ConsoleIcon className="me-1 size-3.5 shrink-0" />
      {t('One-command install')}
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

export function PluginStats({
  plugin,
  className,
}: {
  plugin: Pick<PluginEntry, 'views' | 'copies' | 'hearts'>
  className?: string
}) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-3 font-mono text-[11px] leading-snug text-text-muted tabular-nums',
        className,
      )}
    >
      {STATS.map(([key, label, Icon]) => (
        <span key={key} title={label} className="flex items-center gap-1">
          <Icon className="size-3.5 shrink-0" />
          {number(plugin[key])}
          <span className="sr-only">{label}</span>
        </span>
      ))}
    </span>
  )
}

/** Who made a plugin, with their GitHub picture, a link to their maker's
 *  page. A built-in plugin's is Omarchy, with no page. */
function PluginAuthor({ plugin }: { plugin: PluginEntry }) {
  return (
    <p className="flex min-w-0 font-mono text-[11px] leading-snug text-text-muted">
      {pluginMaker(plugin) ? (
        <a href={makerHref(pluginMaker(plugin)!)} className={makerLinkClass}>
          <MakerAvatar login={pluginMaker(plugin)!} size={14} />
          <span className="truncate">{plugin.author}</span>
        </a>
      ) : (
        <span className="truncate">{plugin.author}</span>
      )}
    </p>
  )
}

/**
 * One plugin in a listing: its picture, name, author under it, up to two
 * lines of its description, its marks and its counts. The name is the link, and
 * stretches over the whole row, so the row is the hit area while its text
 * stays selectable. On a phone the counts take a line of their own under the
 * author, as they'd leave the name no room beside them.
 */
export function PluginRow({ plugin }: { plugin: PluginEntry }) {
  return (
    <article className="group relative flex gap-4 py-5 sm:gap-6">
      {/* The row is as tall as its picture: name and maker at the top,
          the marks level with its bottom edge. */}
      <PluginThumb
        plugin={plugin}
        className="w-32 shrink-0 self-start sm:w-60"
      />
      <div className="flex min-w-0 flex-1 flex-col sm:min-h-[135px]">
        <div className="flex min-w-0 items-baseline gap-4">
          <h3 className="min-w-0 flex-1 text-base leading-snug font-medium text-text wrap-break-word max-sm:line-clamp-2 sm:truncate">
            <a
              href={pluginHref(plugin)}
              className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
            >
              <span className="absolute inset-0" aria-hidden="true" />
              {plugin.name}
            </a>
          </h3>
          <PluginStats plugin={plugin} className="max-sm:hidden" />
        </div>
        {plugin.author ? (
          <div className="mt-1">
            <PluginAuthor plugin={plugin} />
          </div>
        ) : null}
        <PluginStats
          plugin={plugin}
          className="mt-1 flex-wrap gap-y-1 sm:hidden"
        />
        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-text-secondary">
          {plugin.description}
        </p>
        {plugin.verified || plugin.installable ? (
          <MetaLine className="mt-auto pt-3 text-[11px]">
            {plugin.verified ? <VerifiedMark /> : null}
            {plugin.installable ? <InstallMark /> : null}
          </MetaLine>
        ) : null}
      </div>
      {/* The stretched link's focus ring, drawn around the whole row. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 inset-y-1 group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:-outline-offset-2 group-has-[a:focus-visible]:outline-ring"
      />
    </article>
  )
}

/**
 * One plugin in the grid view: its picture on top, then the row's name on
 * one line, author, two lines of description, counts and marks, in the
 * row's sizes. The name is the link and stretches over the whole card, as
 * in the row.
 */
export function PluginTile({ plugin }: { plugin: PluginEntry }) {
  return (
    <article className="group relative flex flex-col gap-3">
      <PluginThumb plugin={plugin} className="w-full" />
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="min-w-0 truncate text-[15px] leading-snug font-medium text-text">
          <a
            href={pluginHref(plugin)}
            className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {plugin.name}
          </a>
        </h3>
        {plugin.author ? <PluginAuthor plugin={plugin} /> : null}
        {/* Two lines of description, kept two lines tall, so the counts
            below line up across a row of cards. */}
        <p className="line-clamp-2 min-h-[2lh] text-[13px] leading-snug text-text-secondary">
          {plugin.description}
        </p>
        <PluginStats plugin={plugin} className="mt-1" />
        {plugin.verified || plugin.installable ? (
          <MetaLine className="text-[11px]">
            {plugin.verified ? <VerifiedMark /> : null}
            {plugin.installable ? <InstallMark /> : null}
          </MetaLine>
        ) : null}
      </div>
      {/* The stretched link's focus ring, drawn around the whole card. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:-outline-offset-2 group-has-[a:focus-visible]:outline-ring"
      />
    </article>
  )
}
