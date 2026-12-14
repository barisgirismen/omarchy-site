export type IsoArch = 'x86_64' | 'aarch64' | 'snapdragon'

/** What Chromium's User-Agent Client Hints say about the machine, from
 *  navigator.userAgentData.getHighEntropyValues(['architecture', 'bitness']). */
export interface ArchHints {
  architecture?: string
  bitness?: string
}

/**
 * The ISO the visitor's own machine most likely boots, from what the
 * browser says about itself: snapdragon for Windows on 64-bit ARM, which
 * runs on Snapdragon laptops, aarch64 for any other 64-bit ARM, x86_64
 * otherwise. Firefox names the CPU in its user agent on Linux; Chromium
 * reports x86_64 there and on Windows whatever the CPU, so only its client
 * hints tell. Macs, iPhones, iPads and Android phones stay on x86_64: an
 * Apple Silicon Mac installs from macOS, not from the ISO, and a phone is
 * not the machine being installed.
 */
export function isoArch(userAgent: string, hints?: ArchHints): IsoArch {
  if (/Mac|iPhone|iPad|Android/.test(userAgent)) return 'x86_64'
  const arm =
    /\b(aarch64|arm64)\b/i.test(userAgent) ||
    (hints?.architecture === 'arm' && hints.bitness === '64')
  if (!arm) return 'x86_64'
  return /Windows/.test(userAgent) ? 'snapdragon' : 'aarch64'
}

/**
 * isoArch, run in <head> before the page paints, naming an ARM visitor's ISO
 * in data-iso-arch on <html> so the install cards are in their order from the
 * first frame (styles.css orders them by it, and the home page sorts its DOM
 * to match once it hydrates). x86_64 sets nothing, so that paint is the
 * server's own. Chromium's client hints answer in a promise, which settles
 * long before the install section is reached; ClientRouter swaps the root's
 * attributes on every navigation, so the answer is put back after each swap.
 * Runs once per document load. The tests hold it to isoArch.
 */
export const isoArchInitScript = String.raw`(function(){try{var w=window;if(w.__isoArch)return;var h=document.documentElement,u=navigator.userAgent,d=navigator.userAgentData;function a(x){if(/Mac|iPhone|iPad|Android/.test(u))return'x86_64';if(!(/\b(aarch64|arm64)\b/i.test(u)||(x&&x.architecture==='arm'&&x.bitness==='64')))return'x86_64';return/Windows/.test(u)?'snapdragon':'aarch64'}function s(v){w.__isoArch=v;if(v==='x86_64')h.removeAttribute('data-iso-arch');else h.setAttribute('data-iso-arch',v)}s(a());document.addEventListener('astro:after-swap',function(){s(w.__isoArch)});if(d&&d.getHighEntropyValues)d.getHighEntropyValues(['architecture','bitness']).then(function(x){s(a(x))},function(){})}catch(e){}})()`

export type IsoLinks = Array<[string, { url: string }]>

/**
 * The ISOs a build links, in version.json's order. A build can name the
 * host they come from: omarchy.cn's copy of the zh-CN edition serves
 * mainland China, so it links iso.omarchy.cn, and offers the China
 * edition's ISOs. That host mirrors every ISO on iso.omarchy.org under the
 * same path, synced every ten minutes.
 */
export function isoLinks(
  isos: Record<string, { url: string }>,
  origin?: string,
): IsoLinks {
  return Object.entries(isos).map(([arch, iso]) => [
    arch,
    { url: new URL(new URL(iso.url).pathname, origin || iso.url).href },
  ])
}
