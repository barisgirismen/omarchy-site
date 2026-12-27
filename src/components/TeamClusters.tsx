import { t, tCountries } from '@/i18n/site'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRightIcon } from '@/components/icons'
import teams from '@/data/teams.json'
import { cn } from '@/lib/utils'

/** Faces shown per cluster before the rest fold into a "+N" that leads to
 *  the teams page, so a cluster stays one hand wide however the team grows.
 *  A lone overflow is shown as a face instead: "+1" takes the same room. */
const MAX_FACES = 8

export function TeamClusters({
  groups = teams,
  maxFaces = MAX_FACES,
  className,
}: {
  groups?: Array<
    Pick<(typeof teams)[number], 'id' | 'name' | 'description' | 'members'>
  >
  maxFaces?: number
  className?: string
} = {}) {
  /** The cluster fanned out by its name. */
  const [open, setOpen] = useState<string | null>(null)
  /** On touch, the face last tapped, as "team/name" so a person on two
   *  teams is lifted in one cluster only. */
  const [picked, setPicked] = useState<string | null>(null)
  /** With a mouse or the keyboard, the face last pointed at. It holds until
   *  the pointer leaves the faces and their name, or focus leaves them, so
   *  the small gaps between faces never drop it. */
  const [pointed, setPointed] = useState<string | null>(null)
  /** Per cluster, the person last named, kept while the name fades out. */
  const [said, setSaid] = useState<Record<string, string>>({})
  const root = useRef<HTMLUListElement>(null)

  const say = (team: string, key: string) =>
    setSaid((last) => (last[team] === key ? last : { ...last, [team]: key }))
  /** Lets go of a pointed face in this cluster only. */
  const release = (team: string) =>
    setPointed((key) => (key?.startsWith(`${team}/`) ? null : key))

  useEffect(() => {
    if (!open && !picked) return
    const away = (event: PointerEvent) => {
      if (root.current?.contains(event.target as Node)) return
      setOpen(null)
      setPicked(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open, picked])
  return (
    <ul
      ref={root}
      className={cn(
        // Clipped 16px out from the column on either side: a face that's
        // pointed at grows 15% and moves its neighbors 14px aside, and the
        // last one in a row has to keep all of itself.
        'mt-6 lg:mt-10 -mx-4 grid items-start gap-x-6 gap-y-2 px-4 lg:gap-y-8 overflow-x-clip sm:grid-cols-2 lg:grid-cols-[repeat(4,auto)]',
        className,
      )}
    >
      {groups.map((team) => {
        const isOpen = open === team.id
        const shown =
          team.members.length <= maxFaces + 1
            ? team.members
            : team.members.slice(0, maxFaces)
        const lit = [pointed, picked].find((key) =>
          key?.startsWith(`${team.id}/`),
        )
        const byKey = (key?: string | null) =>
          shown.find((m) => key === `${team.id}/${m.name}`)
        const named = byKey(lit)
        // Once let go, the last name stays in place to fade out.
        const echo = named ?? byKey(said[team.id])
        const rest = team.members.length - shown.length
        /** Lifts a face for a mouse or keyboard; touch picks on tap. */
        const point = (key: string) => {
          setPointed(key)
          if (byKey(key)) say(team.id, key)
        }
        return (
          <li
            key={team.id}
            data-open={isOpen || undefined}
            className="team-cluster relative flex flex-col gap-3"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => {
                setOpen(isOpen ? null : team.id)
                setPicked(null)
              }}
              className="flex flex-col items-start gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="font-sans text-sm font-medium text-text">
                {t(team.name.replace(/^Omarchy /, ''))}
              </span>
              <span className="font-mono text-xs text-text-muted">
                {t(team.description)}
              </span>
            </button>
            {/* The faces and their name, as wide as the faces: a lifted
                face holds while the pointer is anywhere in here, gaps
                included, and lets go as soon as it leaves. */}
            <div
              className="team-reach flex w-fit max-w-full flex-col gap-3"
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') release(team.id)
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  release(team.id)
              }}
            >
              <ul
                className="team-faces flex gap-(--team-gap)"
                style={
                  {
                    '--n': shown.length + (rest > 0 ? 1 : 0),
                  } as React.CSSProperties
                }
              >
                {shown.map((member, i) => {
                  const key = `${team.id}/${member.name}`
                  const isPicked = picked === key
                  return (
                    <li
                      key={member.name}
                      data-lit={lit === key || undefined}
                      onPointerEnter={(event) => {
                        if (event.pointerType === 'mouse') point(key)
                      }}
                      className="team-face relative"
                      style={
                        {
                          '--z': shown.length + 1 - i,
                          '--i': i,
                        } as React.CSSProperties
                      }
                    >
                      <a
                        href={member.href || undefined}
                        onFocus={(event) => {
                          if (event.currentTarget.matches(':focus-visible'))
                            point(key)
                        }}
                        // On touch a tap picks the person instead of
                        // following the link; the name below carries it.
                        onClick={(event) => {
                          if (matchMedia('(hover: hover)').matches) return
                          event.preventDefault()
                          setPicked(isPicked ? null : key)
                          if (!isPicked) say(team.id, key)
                        }}
                        className="block size-(--team-face) overflow-hidden rounded-full ring-2 ring-(--ground)"
                      >
                        {member.avatar ? (
                          <img
                            src={member.avatar}
                            alt={member.name}
                            width={88}
                            height={88}
                            loading="lazy"
                            decoding="async"
                            // Rounded itself, or it escapes the clip mid-scale.
                            className="size-full rounded-full object-cover"
                          />
                        ) : null}
                      </a>
                    </li>
                  )
                })}
                {rest > 0 ? (
                  <li
                    data-lit={lit === `${team.id}/+` || undefined}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') point(`${team.id}/+`)
                    }}
                    className="team-face relative"
                    style={
                      { '--z': 0, '--i': shown.length } as React.CSSProperties
                    }
                  >
                    <Link
                      to="/teams/"
                      aria-label={t('{count} more on the teams page', {
                        count: rest,
                      })}
                      onFocus={(event) => {
                        if (event.currentTarget.matches(':focus-visible'))
                          point(`${team.id}/+`)
                      }}
                      className="flex size-(--team-face) items-center justify-center rounded-full bg-surface-2 font-mono text-xs text-text-secondary ring-2 ring-(--ground)"
                    >
                      +{rest}
                    </Link>
                  </li>
                ) : null}
              </ul>
              {/* Keep revealed names out of grid sizing so longer names and
                  companies cannot resize columns or move neighbouring faces:
                  the name is laid out against the whole cluster, not these
                  faces. Reserve two lines on narrow screens and three on
                  desktop, including while no person is named. */}
              <p className="h-8 lg:h-12 shrink-0 font-mono text-xs text-text-muted">
                {/* Unkeyed, so from one face to the next only the text
                    changes: the name enters once, not again for each. */}
                {echo ? (
                  <span
                    data-gone={!named || undefined}
                    className="team-named absolute start-0 max-w-full wrap-break-word"
                  >
                    {echo.href ? (
                      <a
                        href={echo.href}
                        className="inline-flex items-center gap-1 text-text underline decoration-transparent underline-offset-[3px] transition-colors duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {echo.name}
                        <ArrowUpRightIcon className="size-3.5" />
                      </a>
                    ) : (
                      <span className="text-text">{echo.name}</span>
                    )}
                    {echo.meta ? ` - ${tCountries(echo.meta)}` : ''}
                  </span>
                ) : null}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
