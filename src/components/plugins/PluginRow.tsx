import { Children } from 'react'
import type { ReactNode, SVGProps } from 'react'
import { ConsoleIcon, CopyIcon, VerifiedIcon } from '@/components/icons'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginEntry } from '@/lib/plugin-catalogue'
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

/**
 * A line of facts set apart by dots, in the mono face. Every item carries
 * the dot before it, and the line is drawn a dot's width to the left of
 * its box and clipped there, so a line that wraps never starts with a dot.
 */
export function MetaLine({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'min-w-0 overflow-hidden font-mono leading-snug text-text-muted',
        className,
      )}
    >
      <div className="-ms-[1.5em] flex flex-wrap items-center gap-y-0.5 [&>*]:flex [&>*]:min-w-0 [&>*]:items-center [&>*]:before:w-[1.5em] [&>*]:before:shrink-0 [&>*]:before:text-center [&>*]:before:content-['·']">
        {Children.toArray(children)}
      </div>
    </div>
  )
}

/** The marks a plugin earns: verified by the marketplace, and installed
 *  with one command. A plugin without either has neither mark. */
export function VerifiedMark() {
  return (
    <span className="flex items-center gap-1 text-brand">
      <VerifiedIcon className="size-3.5 shrink-0" />
      {t('Verified')}
    </span>
  )
}

export function InstallMark() {
  return (
    <span className="flex items-center gap-1 text-text-secondary">
      <ConsoleIcon className="size-3.5 shrink-0" />
      {t('One-command install')}
    </span>
  )
}

function EyeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M2.75 12C4.75 7.75 8 5.75 12 5.75C16 5.75 19.25 7.75 21.25 12C19.25 16.25 16 18.25 12 18.25C8 18.25 4.75 16.25 2.75 12Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="12"
        cy="12"
        r="2.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

function HeartOutlineIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M12 5.57193C18.3331 -0.86765 29.1898 11.0916 12 20.75C-5.18982 11.0916 5.66687 -0.867651 12 5.57193Z"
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
  ['hearts', t('Hearts'), HeartOutlineIcon],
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

/**
 * One plugin in a listing: its picture, name and author, up to two lines
 * of its description, its marks and its counts. The name is the link, and
 * stretches over the whole row, so the row is the hit area while its text
 * stays selectable.
 */
export function PluginRow({ plugin }: { plugin: PluginEntry }) {
  return (
    <article className="group relative flex items-center gap-4 py-3.5 sm:gap-5">
      <PluginThumb plugin={plugin} className="w-24 shrink-0 sm:w-32" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="min-w-0 truncate text-[15px] leading-snug font-medium text-text">
          <a
            href={pluginHref(plugin)}
            className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
          >
            <span className="absolute inset-0" aria-hidden="true" />
            {plugin.name}
          </a>
        </h3>
        <p className="line-clamp-2 text-[13px] leading-snug text-text-secondary">
          {plugin.description}
        </p>
        <div className="flex min-w-0 items-center gap-4">
          <MetaLine className="flex-1 text-[11px]">
            {plugin.author ? (
              <span className="min-w-0 truncate">{plugin.author}</span>
            ) : null}
            {plugin.verified ? <VerifiedMark /> : null}
            {plugin.installable ? <InstallMark /> : null}
          </MetaLine>
          <PluginStats plugin={plugin} />
        </div>
      </div>
      {/* The stretched link's focus ring, drawn around the whole row. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-2 inset-y-0 group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:-outline-offset-2 group-has-[a:focus-visible]:outline-ring"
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
        {plugin.author ? (
          <p className="truncate font-mono text-[11px] leading-snug text-text-muted">
            {plugin.author}
          </p>
        ) : null}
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
