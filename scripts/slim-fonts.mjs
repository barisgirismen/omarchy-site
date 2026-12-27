// The brand fonts carry weights from 100 up; the site sets nothing below 400.
// Without the light ones every font file is about a quarter smaller, and the
// letters are drawn from the same outlines.
import subsetFont from 'subset-font'

const LETTERS = Array.from({ length: 0xffff }, (_, i) =>
  i < 0xd800 || i > 0xdfff ? String.fromCharCode(i) : '',
).join('')

export const slimFonts = () => ({
  name: 'slim-fonts',
  async generateBundle(_, bundle) {
    for (const file of Object.values(bundle))
      if (/-wght-(normal|italic)\.[^/]*woff2$/.test(file.fileName))
        file.source = await subsetFont(Buffer.from(file.source), LETTERS, {
          targetFormat: 'woff2',
          variationAxes: { wght: { min: 400, max: 900 } },
        })
  },
})
