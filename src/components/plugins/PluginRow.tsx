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
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.9999 4C16.239 3.99997 20.3385 6.61119 22.8881 11.5405L23.1257 11.9999L22.8881 12.4594C20.3385 17.3887 16.239 20 11.9999 20C7.76072 20 3.66123 17.3888 1.11164 12.4595L0.874023 12.0001L1.11164 11.5406C3.66123 6.6113 7.76071 4.00003 11.9999 4ZM8.49988 12C8.49988 10.067 10.0669 8.5 11.9999 8.5C13.9329 8.5 15.4999 10.067 15.4999 12C15.4999 13.933 13.9329 15.5 11.9999 15.5C10.0669 15.5 8.49988 13.933 8.49988 12Z"
        fill="currentColor"
      />
    </svg>
  )
}

function HeartIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M8 3C6.48169 3 4.96498 3.60857 3.83296 4.81606C2.69616 6.02865 2 7.78592 2 10C2 13.3448 4.37277 16.1023 6.58187 17.9272C7.71336 18.8619 8.86688 19.6065 9.7917 20.1203C10.2539 20.377 10.6687 20.5816 11.004 20.7253C11.1707 20.7967 11.3289 20.858 11.4705 20.9033C11.5784 20.9378 11.7841 21 12 21C12.2159 21 12.4216 20.9378 12.5295 20.9033C12.6711 20.858 12.8293 20.7967 12.996 20.7253C13.3313 20.5816 13.7461 20.377 14.2083 20.1203C15.1331 19.6065 16.2866 18.8619 17.4181 17.9272C19.6272 16.1023 22 13.3448 22 10C22 7.78592 21.3038 6.02865 20.167 4.81606C19.035 3.60857 17.5183 3 16 3C14.5455 3 13.3815 3.4369 12.5836 3.8721C12.3615 3.99329 12.1665 4.11496 12 4.22818C11.8335 4.11496 11.6385 3.99329 11.4164 3.8721C10.6185 3.4369 9.45449 3 8 3Z"
        fill="currentColor"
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
 * stays selectable.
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
          <h3 className="min-w-0 flex-1 truncate text-base leading-snug font-medium text-text">
            <a
              href={pluginHref(plugin)}
              className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
            >
              <span className="absolute inset-0" aria-hidden="true" />
              {plugin.name}
            </a>
          </h3>
          <PluginStats plugin={plugin} />
        </div>
        {plugin.author ? (
          <div className="mt-1">
            <PluginAuthor plugin={plugin} />
          </div>
        ) : null}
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
