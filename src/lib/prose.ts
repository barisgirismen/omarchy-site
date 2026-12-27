// Rendering and extraction must agree on exact innerHTML translation keys.
export const PROSE =
  /<(p|h[1-6]|figcaption|li|dt|dd|th|td|caption)\b([^>]*)>([\s\S]*?)<\/\1>/g

export function meetupRules(html: string) {
  return html.replace(/<div class="meetups__calendar">[\s\S]*?<\/div>\s*/, '')
}
