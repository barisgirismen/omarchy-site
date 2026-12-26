/**
 * The font files a text is drawn from, read off a stylesheet's @font-face
 * rules the way the browser picks among them: for each character, the face of
 * the family and style whose unicode-range covers it, the last declared one
 * where several do. Files come back by name, in the order the text first
 * needs them; a character no face covers needs no file.
 */
export function fontFilesFor(
  css: string,
  text: string,
  families: string[],
  style = 'normal',
): string[] {
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)]
    .map(([, rule]) => ({
      family: rule.match(/font-family:\s*['"]?([^'";]+?)['"]?\s*;/)?.[1],
      style: rule.match(/font-style:\s*(\w+)/)?.[1] ?? 'normal',
      file: rule.match(/url\(['"]?(?:[^'")]*\/)?([^/'")]+)['"]?\)/)?.[1],
      ranges: parseRanges(rule.match(/unicode-range:([^;]+)/)?.[1]),
    }))
    .filter((face) => face.style === style && face.file)
  const files = new Set<string>()
  for (const char of new Set(text)) {
    const point = char.codePointAt(0)!
    for (const family of families) {
      const face = faces
        .filter(
          (face) =>
            face.family === family &&
            face.ranges.some(([from, to]) => point >= from && point <= to),
        )
        .at(-1)
      if (face) files.add(face.file!)
    }
  }
  return [...files]
}

/** "U+0000-00FF, U+0131" as [[0, 255], [305, 305]]; no range covers it all. */
function parseRanges(value: string | undefined): Array<[number, number]> {
  if (!value) return [[0, 0x10ffff]]
  return value.split(',').map((range) => {
    const [from, to = from] = range.trim().replace(/^U\+/i, '').split('-')
    return [parseInt(from, 16), parseInt(to, 16)]
  })
}
