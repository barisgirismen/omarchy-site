const motion = matchMedia('(prefers-reduced-motion: no-preference)')
let stop = () => {}

/**
 * A post's videos are short loops that show a feature moving, so they play
 * while they're on screen and stop when they leave it. A reader who wants
 * less motion gets them still, on their first frame, to play with the
 * controls; and one the reader pauses stays paused until they play it again.
 */
export function playNewsVideos() {
  stop()
  const videos = [
    ...document.querySelectorAll<HTMLVideoElement>('video[data-autoplay]'),
  ]
  if (!videos.length) return
  const inView = new Set<HTMLVideoElement>()
  const held = new WeakSet<HTMLVideoElement>()
  const pausing = new WeakSet<HTMLVideoElement>()

  const pause = (video: HTMLVideoElement) => {
    if (video.paused) return
    pausing.add(video)
    video.pause()
  }
  const sync = (video: HTMLVideoElement) => {
    // A play the browser refuses (Low Power Mode, data saver) leaves the
    // video on its first frame, with the controls to start it.
    if (inView.has(video) && motion.matches && !held.has(video))
      video.play().catch(() => {})
    else pause(video)
  }
  const onPause = (event: Event) => {
    const video = event.currentTarget as HTMLVideoElement
    if (!pausing.delete(video)) held.add(video)
  }
  const onPlay = (event: Event) => {
    held.delete(event.currentTarget as HTMLVideoElement)
  }
  const syncAll = () => videos.forEach(sync)

  // Load a little ahead of the screen, so a video has its first frame by the
  // time it's seen.
  const near = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const video = target as HTMLVideoElement
        if (isIntersecting && video.preload === 'none')
          video.preload = 'metadata'
      }
    },
    { rootMargin: '25% 0px' },
  )
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const video = target as HTMLVideoElement
      if (isIntersecting) inView.add(video)
      else inView.delete(video)
      sync(video)
    }
  })
  for (const video of videos) {
    video.addEventListener('pause', onPause)
    video.addEventListener('play', onPlay)
    near.observe(video)
    seen.observe(video)
  }
  motion.addEventListener('change', syncAll)

  stop = () => {
    near.disconnect()
    seen.disconnect()
    motion.removeEventListener('change', syncAll)
    for (const video of videos) {
      video.removeEventListener('pause', onPause)
      video.removeEventListener('play', onPlay)
    }
  }
}
