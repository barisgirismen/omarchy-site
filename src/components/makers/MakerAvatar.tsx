import { detailLinkClass } from '@/components/DirectoryToolbar'
import { avatarUrl, makerHref } from '@/lib/makers'
import { cn } from '@/lib/utils'

/**
 * A maker's GitHub picture beside their name: square and outlined like the
 * site's other pictures, on the surface colour while it loads. It's
 * decoration, so it has no alt text; the name beside it says who. Fetched
 * at twice its size for sharp screens, and only once it's near view.
 */
export function MakerAvatar({
  login,
  size,
  className,
}: {
  login: string
  /** Its size in CSS px. */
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

/** A maker's picture and name on a card, one link to their page. It sits
 *  above the card's stretched link, so it's a target of its own, and pointing
 *  at it underlines its name, not the card's (DirectoryTile). The line is near
 *  enough the letters to be inside the name's box, which cuts long ones off. */
export const makerLinkClass =
  'maker-link relative flex min-w-0 items-center gap-1.5 text-text-muted decoration-border-strong underline-offset-2 transition-colors duration-150 ease-out hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** A maker in a page's details: their picture and name, one link to their
 *  maker's page, as in the byline. */
export function MakerLink({ login, name }: { login: string; name: string }) {
  return (
    <a
      href={makerHref(login)}
      className={cn(detailLinkClass, 'inline-flex items-center')}
    >
      <MakerAvatar login={login} size={16} className="me-1.5" />
      {name}
    </a>
  )
}
