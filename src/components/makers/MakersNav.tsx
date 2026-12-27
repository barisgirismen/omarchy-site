import type { MouseEvent } from 'react'
import { dividedClass } from '@/components/DirectoryToolbar'
import {
  sideLinkActiveClass,
  sideLinkClass,
  sideListClass,
} from '@/components/ManualLayout'
import { PUBLISH_PATH, plainClick } from '@/components/ThemesLayout'
import { number } from '@/i18n/format'
import { t } from '@/i18n/site'
import { MAKER_KINDS } from '@/lib/makers'
import type { MakerKind } from '@/lib/makers'
import { cn } from '@/lib/utils'

export const kindLabel = (kind: MakerKind) =>
  ({
    all: t('All makers'),
    themes: t('Theme makers'),
    plugins: t('Plugin makers'),
  })[kind]

export const kindHref = (kind: MakerKind) =>
  kind === 'all' ? '/makers/' : `/makers/?kind=${kind}`

/** The two ways to become one. */
export const PUBLISH_LINKS = [
  ['/plugins/publish/', t('Publish a plugin')],
  [PUBLISH_PATH, t('Publish a theme')],
] as const

/**
 * The makers page's left column, where the theme and plugin directories
 * list their collections: everyone, the plugin makers and the theme
 * makers, each with how many, then how to publish.
 */
export function MakersNav({
  active,
  counts,
  onPick,
}: {
  active: MakerKind
  counts: Record<MakerKind, number>
  onPick: (kind: MakerKind) => void
}) {
  const pick = (kind: MakerKind) => (event: MouseEvent) => {
    if (!plainClick(event)) return
    event.preventDefault()
    onPick(kind)
  }
  return (
    <aside
      aria-label={t('Makers')}
      data-manual-toc
      suppressHydrationWarning
      className={sideListClass}
    >
      <div className="pr-[calc(var(--nav-split-inset,2rem)-0.5rem)]">
        <ol>
          {MAKER_KINDS.map((kind) => (
            <li key={kind}>
              <a
                href={kindHref(kind)}
                aria-current={kind === active ? 'page' : undefined}
                onClick={pick(kind)}
                className={cn(
                  sideLinkClass,
                  'flex items-baseline justify-between gap-3',
                  kind === active && sideLinkActiveClass,
                )}
              >
                <span className="truncate">{kindLabel(kind)}</span>
                <span className="shrink-0 font-mono text-[11px] font-normal text-text-muted tabular-nums">
                  {number(counts[kind])}
                </span>
              </a>
            </li>
          ))}
        </ol>
        <ul className={dividedClass}>
          {PUBLISH_LINKS.map(([href, label]) => (
            <li key={href}>
              <a href={href} className={sideLinkClass}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
