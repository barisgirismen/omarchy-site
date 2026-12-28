import type { ReactNode } from 'react'
import { PageWordmark } from '@/components/PageWordmark'

/** A directory's title and line. A phone's navbar has the wordmark already. */
export function ListingHeading({
  title,
  to,
  children,
}: {
  title: string
  to: string
  children: ReactNode
}) {
  return (
    <header className="pb-5 sm:pb-6">
      <a
        href={to}
        className="group pointer-events-none block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring [&_[role=img]]:pointer-events-auto"
      >
        <div className="hidden sm:block">
          <PageWordmark />
        </div>
        <h1 className="page-subtitle pointer-events-auto w-fit text-[26px] leading-8 font-semibold tracking-[-0.03em] text-text group-hover:underline group-hover:underline-offset-4 max-sm:font-sans! sm:mx-auto sm:text-sm sm:leading-5 sm:font-medium sm:tracking-[0.18em] sm:text-brand sm:uppercase">
          {title}
        </h1>
      </a>
      <p className="mx-auto mt-2 max-w-2xl text-start text-[13px] leading-5 text-pretty text-text-secondary sm:mt-4 sm:text-center sm:text-sm sm:leading-relaxed">
        {children}
      </p>
    </header>
  )
}
