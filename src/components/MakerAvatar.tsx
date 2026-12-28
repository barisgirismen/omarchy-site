import { makerHref } from '@/lib/makers'
import { cn } from '@/lib/utils'

/** A GitHub picture at any size. */
export const avatarUrl = (login: string, size: number) =>
  `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=${size}`

/** A maker's GitHub picture, for beside their name: the name says who. */
export function MakerAvatar({
  login,
  size,
  className,
}: {
  login: string
  size: number
  className?: string
}) {
  return (
    <img
      src={avatarUrl(login, size * 2)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn(
        'img-outlined inline-block shrink-0 bg-surface-2 object-cover',
        className,
      )}
      style={{ width: size, height: size }}
    />
  )
}

/** Who made a card's theme or plugin, over the card's own link. Pointing at it
 *  underlines the maker, not the card's name (DirectoryTile). */
export function MakerLink({ login }: { login: string }) {
  return (
    <a
      href={makerHref(login)}
      className="maker-link relative flex min-w-0 items-center gap-1.5 text-text-muted decoration-border-strong underline-offset-2 transition-colors duration-150 ease-out hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <MakerAvatar login={login} size={16} />
      <span className="truncate">{login}</span>
    </a>
  )
}
