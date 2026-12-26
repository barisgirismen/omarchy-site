import { useCallback, useState } from 'react'

/**
 * Whether a picture didn't load, for one from another site (the plugin
 * marketplace's), which may turn a visitor away: what's there for something
 * without a picture then takes its place, not an empty box. Spread the
 * second value on the <img>. One that failed before the page's script ran
 * has had its error event, so it's asked as well.
 */
export function useImageFailed(src: string | null | undefined) {
  const [failed, setFailed] = useState<string | null>(null)
  const onError = useCallback(() => setFailed(src ?? null), [src])
  const ref = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.currentSrc && img.complete && !img.naturalWidth) onError()
    },
    [onError],
  )
  return [Boolean(src) && failed === src, { ref, onError }] as const
}
