import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { PageWordmark } from '@/components/PageWordmark'

/** The phone navbar already carries the wordmark. Keep the title beside
 * the search controls on small screens, with the full masthead above sm. */
export function ListingHeading({
  title,
  to,
  children,
}: {
  title: string
  to?: string
  children: ReactNode
}) {
  const heading = (
    <>
      <div className="hidden sm:block">
        <PageWordmark />
      </div>
      <h1
        className={cn(
          'w-fit text-[26px] leading-8 font-semibold tracking-[-0.03em] text-text group-hover:underline group-hover:underline-offset-4 sm:mx-auto sm:text-sm sm:leading-5 sm:font-medium sm:tracking-[0.18em] sm:text-brand sm:uppercase',
          // Linked directory labels use the same face as PageHeading
          // while the wordmark is visible.
          to && 'page-subtitle max-sm:font-sans!',
        )}
      >
        {title}
      </h1>
    </>
  )
  return (
    <header className="pb-5 sm:pb-6">
      {to ? (
        <a
          href={to}
          className="group pointer-events-none block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring [&>h1]:pointer-events-auto [&_[role=img]]:pointer-events-auto"
        >
          {heading}
        </a>
      ) : (
        heading
      )}
      <div className="mx-auto mt-2 max-w-2xl text-start text-[13px] leading-5 text-pretty text-text-secondary sm:mt-4 sm:text-center sm:text-sm sm:leading-relaxed">
        {children}
      </div>
    </header>
  )
}
