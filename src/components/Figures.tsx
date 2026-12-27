import { t } from '@/i18n/site'
import { number as formatNumber } from '@/i18n/format'
import { Link } from '@tanstack/react-router'
import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { BankIcon, DownloadIcon, GithubIcon } from '@/components/icons'

export type Momentum = {
  foundation: { total: number }
  downloads: { total: number; post: string }
  github: { stars: number }
}

/**
 * Counts a card's figure up from zero the first time the card scrolls into
 * view. The server HTML carries the final values, so a card that is already on
 * screen when the page hydrates keeps them: a number someone has seen never
 * drops back to zero. Off-screen cards switch to zero before the next paint.
 */
function useCountUp() {
  const ref = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { top, bottom } = el.getBoundingClientRect()
    if (bottom > 0 && top < innerHeight) return
    setProgress(0)
    let frame = 0
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        const t0 = performance.now()
        const step = (t: number) => {
          const p = Math.min(1, Math.max(0, (t - t0) / 1100))
          setProgress(1 - Math.pow(1 - p, 3))
          if (p < 1) frame = requestAnimationFrame(step)
        }
        frame = requestAnimationFrame(step)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])
  return { ref, progress }
}

function Count({
  value,
  progress,
  prefix = '',
  suffix = '',
}: {
  value: number
  progress: number
  prefix?: string
  suffix?: string
}) {
  return (
    <>
      {prefix}
      {formatNumber(value * progress, 0)}
      {suffix}
    </>
  )
}

function Card({
  icon,
  children,
  innerRef,
}: {
  icon: ReactNode
  children: ReactNode
  innerRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <div
      ref={innerRef}
      className="ring-elevation ring-elevation-hover relative flex flex-col bg-surface p-6"
    >
      <div className="hidden md:block">{icon}</div>
      {children}
    </div>
  )
}

const number =
  'flex items-center gap-3 font-sans text-3xl font-semibold tracking-tight text-text tabular-nums md:mt-4'
const label = 'mt-1 block text-sm text-text-secondary'
// Stretched over its card, so the whole card is the link.
const more =
  'mt-auto self-start pt-4 before:absolute before:inset-0 text-[13px] font-medium text-brand underline decoration-transparent underline-offset-[3px] transition-colors duration-150 ease-out hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

export function Figures({ momentum }: { momentum: Momentum }) {
  const { foundation, downloads, github } = momentum
  const funding = useCountUp()
  const isos = useCountUp()
  const repo = useCountUp()

  return (
    <div className="mt-6 lg:mt-10 grid gap-4 md:grid-cols-3">
      <Card
        icon={<BankIcon className="size-5 text-brand" />}
        innerRef={funding.ref}
      >
        <span className={number}>
          <Count
            value={foundation.total * 1_000_000}
            progress={funding.progress}
            prefix="$"
          />
          <BankIcon className="size-5 shrink-0 text-brand md:hidden" />
        </span>
        <span className={label}>{t('pledged to the Omacom Foundation')}</span>
        <Link to="/$/" params={{ _splat: 'foundation' }} className={more}>
          {t('About the foundation')}
        </Link>
      </Card>

      <Card
        icon={<DownloadIcon className="size-5 text-brand" />}
        innerRef={isos.ref}
      >
        <span className={number}>
          <Count value={downloads.total} progress={isos.progress} />
          <DownloadIcon className="size-5 shrink-0 text-brand md:hidden" />
        </span>
        <span className={label}>{t('ISO downloads in year one')}</span>
        <Link to={downloads.post} className={more}>
          {t('The numbers')}
        </Link>
      </Card>

      <Card
        icon={<GithubIcon className="size-5 text-brand" />}
        innerRef={repo.ref}
      >
        <span className={number}>
          <Count value={github.stars} progress={repo.progress} />
          <GithubIcon className="size-5 shrink-0 text-brand md:hidden" />
        </span>
        <span className={label}>{t('stars on GitHub')}</span>
        <a href="https://github.com/omacom/omarchy" className={more}>
          {t('The repo')}
        </a>
      </Card>
    </div>
  )
}
