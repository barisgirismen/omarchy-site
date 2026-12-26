import type { ReactNode } from 'react'
import { LoaderProvider } from './router-shim'
import { ManualContent, ManualToc } from '../components/ManualLayout'
import type { getManualToc } from './data'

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

/** The chapter column, swapped with each page. */
export function ManualIsland({
  toc,
  activePath,
  children,
}: {
  toc: Toc
  activePath: string
  children: ReactNode
}) {
  return (
    <LoaderProvider value={null} activePath={activePath}>
      <ManualContent toc={toc}>{children}</ManualContent>
    </LoaderProvider>
  )
}
