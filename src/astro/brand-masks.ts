import omaLogoSvg from '../../brand/oma-logo-mask.svg?raw'
import omarchyLogoSvg from '../../brand/omarchy-logo.svg?raw'
import { WORDMARK_ROWS, WORDMARK_WIDTH } from '@/data/wordmark-bitmap'
import { bitmapSvg, type PageMask } from '@/lib/page-masks'

/** The shapes every page can use, for the layout: the wordmark in headings,
 *  header and footer, and the logo and OMA logo on /brand and /foundation.
 *  Server only: the files are read at build time, not shipped as scripts. */
export const BRAND_MASKS: PageMask[] = [
  { name: 'omarchy-wordmark', svg: bitmapSvg(WORDMARK_ROWS, WORDMARK_WIDTH) },
  { name: 'omarchy-logo', svg: omarchyLogoSvg },
  { name: 'oma-logo', svg: omaLogoSvg },
]
