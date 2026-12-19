import type { ReactNode } from 'react'
import { LoaderProvider } from './router-shim'
import { ManualContent, ManualToc } from '../components/ManualLayout'
import type { chapterHeadings, getManualToc } from './data'

type Toc = ReturnType<typeof getManualToc>

/** The manual's chapter list, an island of its own so it can persist. */
export function ManualTocIsland({
  toc,
  activePath,
}: {
  toc: Toc
  activePath: string
}) {
  return (
    <LoaderProvider value={null} activePath={activePath}>
      <ManualToc toc={toc} activePath={activePath} />
    </LoaderProvider>
  )
}

/** The chapter column and its sections, swapped with each page. */
export function ManualIsland({
  toc,
  headings,
  activePath,
  children,
}: {
  toc: Toc
  headings: ReturnType<typeof chapterHeadings>
  activePath: string
  children: ReactNode
}) {
  return (
    <LoaderProvider value={null} activePath={activePath}>
      <ManualContent toc={toc} headings={headings}>
        {children}
      </ManualContent>
    </LoaderProvider>
  )
}
