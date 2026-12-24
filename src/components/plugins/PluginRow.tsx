import type { SVGProps } from 'react'
import {
  listNameClass,
  listRowClass,
  listTextClass,
  tileTitleClass,
} from '@/components/DirectoryToolbar'
import { PixelLabel } from '@/components/PixelLabel'
import { ConsoleIcon, CopyIcon, VerifiedIcon } from '@/components/icons'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { pluginHref } from '@/lib/plugin-catalogue'
import type { PluginEntry } from '@/lib/plugin-catalogue'
import { MakerAvatar, makerLinkClass } from '@/components/makers/MakerAvatar'
import { makerHref, makerKey, pluginMaker, type Maker } from '@/lib/makers'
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
  const initials =
    plugin.initials ||
    Array.from(plugin.name).slice(0, 2).join('').toUpperCase()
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

export function InstallMark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className="flex items-center text-text-secondary"
      title={compact ? t('One-command install') : undefined}
    >
      <ConsoleIcon
        className={cn('me-1 size-3.5 shrink-0', compact && 'text-brand')}
      />
      {compact ? t('1 command') : t('One-command install')}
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
        'flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] leading-snug text-text-secondary tabular-nums sm:gap-x-3',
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

type PluginProps = { plugin: PluginEntry; profile?: Maker }

/** Who made a plugin, with their GitHub picture, a link to their maker's
 *  page. A built-in plugin's is Omarchy, with no page. */
function PluginAuthor({ plugin, profile }: PluginProps) {
  // Keep distinct credits (including collaborators) without linking a
  // maker back to the profile the reader is already on.
  if (!plugin.author) return null
  if (profile) {
    const author = makerKey(plugin.author.trim())
    if (
      author === makerKey(profile.login) ||
      author === makerKey(profile.name ?? '')
    )
      return null
  }
  return (
    <p className="flex min-w-0 font-mono text-xs leading-snug text-text-muted">
      {!profile && pluginMaker(plugin) ? (
        <a href={makerHref(pluginMaker(plugin)!)} className={makerLinkClass}>
          <MakerAvatar login={pluginMaker(plugin)!} size={16} />
          <span className="truncate">{plugin.author}</span>
        </a>
      ) : (
        <span className="truncate">{plugin.author}</span>
      )}
    </p>
  )
}

/**
 * One plugin in a listing: a small picture, its name with its marks, a line of
 * its description and its author, then its counts in columns that line up
 * down the list. The name is the link, and stretches over the whole row, so
 * the row is the hit area while its text stays selectable. A phone has room
 * for one count, its hearts, beside the author.
 */
export function PluginRow({ plugin, profile }: PluginProps) {
  return (
    <article className={cn(listRowClass, 'max-sm:items-start')}>
      <PluginThumb plugin={plugin} className="w-24 shrink-0 sm:w-28" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <h3 className={cn(listNameClass, 'min-w-0')}>
            <a
              href={pluginHref(plugin)}
              className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
            >
              <span className="absolute inset-0" aria-hidden="true" />
              {plugin.name}
            </a>
          </h3>
          {plugin.verified ? (
            <span title={t('Verified')} className="shrink-0 text-brand">
              <VerifiedIcon className="size-4" />
              <span className="sr-only">{t('Verified')}</span>
            </span>
          ) : null}
          {plugin.installable ? (
            <span
              title={t('One-command install')}
              className="shrink-0 text-text-muted"
            >
              <ConsoleIcon className="size-4" />
              <span className="sr-only">{t('One-command install')}</span>
            </span>
          ) : null}
        </div>
        <p className={listTextClass}>{plugin.description}</p>
        <div className="mt-1 flex min-w-0 items-center gap-3 empty:hidden">
          <PluginAuthor plugin={plugin} profile={profile} />
          <PluginStats
            plugin={plugin}
            className="ms-auto shrink-0 sm:hidden [&>span:not(:last-child)]:hidden"
          />
        </div>
      </div>
      <PluginStats
        plugin={plugin}
        className="hidden shrink-0 flex-nowrap sm:flex sm:gap-x-3 [&>span]:min-w-15 [&>span:last-child]:min-w-9.5"
      />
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
 * one line, author, two lines of description and a footer for counts and
 * marks. The name is the link and stretches over the whole card, as
 * in the row.
 */
export function PluginTile({ plugin, profile }: PluginProps) {
  return (
    <article className="group relative flex h-full flex-col bg-surface ring-1 ring-text/15 hover:ring-brand">
      <PluginThumb plugin={plugin} className="w-full" />
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-1.5 px-4',
          profile ? 'max-sm:px-3 max-sm:pt-2 max-sm:pb-2.5 sm:gap-0' : 'py-3.5',
        )}
      >
        <div
          className={
            profile
              ? 'flex min-w-0 flex-col justify-center gap-0.5 sm:min-h-(--nav-h) sm:py-1'
              : 'contents'
          }
        >
          <h3 className={tileTitleClass(!!profile)}>
            <a
              href={pluginHref(plugin)}
              className="decoration-border-strong underline-offset-3 group-hover:underline focus-visible:outline-none"
            >
              <span className="absolute inset-0" aria-hidden="true" />
              {plugin.name}
            </a>
          </h3>
          <PluginAuthor plugin={plugin} profile={profile} />
        </div>
        {/* Two lines of description, kept two lines tall, so the counts
            below line up across a row of cards. */}
        <p
          className={cn(
            'mt-1 mb-1.5 line-clamp-2 min-h-10 font-sans text-sm leading-5 text-text-secondary',
            profile && 'sm:mt-0 sm:mb-3',
          )}
        >
          {plugin.description}
        </p>
        <div
          className={cn(
            'mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-text/15 pt-3.5 font-mono text-[11px] leading-4',
            profile && 'sm:min-h-(--nav-h) sm:py-1',
          )}
        >
          <PluginStats
            plugin={plugin}
            className={cn(
              'me-auto gap-x-2 leading-4',
              profile && 'max-sm:gap-x-1.5 max-sm:[&>span]:gap-0.5',
            )}
          />
          {plugin.verified ? (
            <span title={t('Verified')} className="text-brand">
              <VerifiedIcon className="size-3.5" />
              <span className="sr-only">{t('Verified')}</span>
            </span>
          ) : null}
          {plugin.installable ? <InstallMark compact /> : null}
        </div>
      </div>
      {/* The stretched link's focus ring, drawn around the whole card. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 group-has-[a:focus-visible]:outline-2 group-has-[a:focus-visible]:-outline-offset-2 group-has-[a:focus-visible]:outline-ring"
      />
    </article>
  )
}
