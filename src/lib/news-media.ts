import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

type Size = { width: number; height: number }

const MEDIA = /<(img|video)\b([^>]*?)\s*(\/?)>/g
const LOCAL_SRC = /\ssrc="(\/news\/[^"]+)"/

/**
 * A post's pictures and videos as its page serves them. Each one gets its
 * size, so the text after it holds still while it loads; every picture but
 * the first waits until the reader nears it; and a video loads nothing up
 * front and has controls to pause it. One the post autoplays is marked for
 * news-videos.ts instead, which plays it in view unless the reader wants
 * less motion. The post's HTML is what its translations are hashed against,
 * so this is done to every edition as the page is rendered, not in
 * bin/build-news.
 */
export function withMediaAttributes(
  html: string,
  sizes: ReadonlyMap<string, Size>,
): string {
  let index = 0
  return html.replace(MEDIA, (_, tag: string, attrs: string, slash: string) => {
    const first = index++ === 0
    const size = sizes.get(attrs.match(LOCAL_SRC)?.[1] ?? '')
    if (size && !/\sheight=/.test(attrs)) {
      // A width the post sets ({: width="380"}) keeps the picture's shape.
      const width = Number(attrs.match(/\swidth="(\d+)"/)?.[1] ?? size.width)
      const height = Math.round((width * size.height) / size.width)
      attrs = `${attrs.replace(/\swidth="\d+"/, '')} width="${width}" height="${height}"`
      // Chromium takes a picture's shape from these, but leaves a video that
      // hasn't loaded at 2:1 until it has.
      if (tag === 'video')
        attrs += ` style="aspect-ratio: ${width} / ${height}"`
    }
    if (tag === 'img' && !first && !/\sloading=/.test(attrs))
      attrs += ' loading="lazy"'
    if (tag === 'video') {
      const autoplay = /\sautoplay\b/.test(attrs)
      attrs = `${attrs.replace(/\s(autoplay|preload|controls)(="[^"]*")?(?=\s|$)/g, '')} preload="none" controls controlslist="nodownload noplaybackrate noremoteplayback" disablepictureinpicture`
      if (autoplay) attrs += ' data-autoplay'
    }
    return `<${tag}${attrs}${slash ? ' /' : ''}>`
  })
}

// The checkout the files are served from, as in dev-passthrough.mjs and
// assemble-static.mjs.
const SITE = process.env.OMARCHY_SITE_DIR ?? process.cwd()
const sizeCache = new Map<string, Promise<Size | undefined>>()

/** The sizes of a post's own pictures and videos, read from their files. */
export async function mediaSizes(html: string): Promise<Map<string, Size>> {
  const sizes = new Map<string, Size>()
  for (const [, tag, attrs] of html.matchAll(MEDIA)) {
    const src = attrs.match(LOCAL_SRC)?.[1]
    if (!src) continue
    if (!sizeCache.has(src))
      sizeCache.set(src, readSize(tag, path.join(SITE, src)))
    const size = await sizeCache.get(src)
    if (size) sizes.set(src, size)
  }
  return sizes
}

async function readSize(tag: string, file: string): Promise<Size | undefined> {
  if (tag === 'video') return videoSize(await readFile(file))
  const { width, height } = await sharp(file).metadata()
  return width && height ? { width, height } : undefined
}

/** An MP4's or MOV's display size, from its first video track's header. A
 *  WebM has no such header, so it goes without a size. */
function videoSize(data: Buffer): Size | undefined {
  for (
    let at = data.indexOf('tkhd');
    at > 0;
    at = data.indexOf('tkhd', at + 4)
  ) {
    // The header ends in its width and height, 16.16 fixed point; the fields
    // before them are longer in a version 1 header. An audio track's are 0.
    const end = at + (data[at + 4] === 1 ? 92 : 80)
    const width = Math.round(data.readUInt32BE(end) / 65536)
    const height = Math.round(data.readUInt32BE(end + 4) / 65536)
    if (width && height) return { width, height }
  }
  return undefined
}
