/**
 * Runs right after the page's HTML, on a page that opens on a hero (home,
 * 404), and keeps the bar's hero state true to the scroll until the header
 * island takes it over.
 *
 * The router can restore a scroll past the hero before the header loads.
 * Match the header's surface and wordmark until its first paint writes
 * --nav-fill. Only switch to a blended copy of the labels if the server
 * started the bar with one. Other headers show their own labels throughout.
 */
export const navScrollInitScript = `(function(){try{var b=document.querySelector('header>div'),h=document.querySelector('[data-hero-sentinel]');if(!b||!h||!b.closest('astro-island[ssr]'))return;var p=matchMedia('(max-width: 767.98px)'),g=b.hasAttribute('data-nav-blend')&&document.querySelector('[data-nav-ghost]');var f=function(){if(b.style.getPropertyValue('--nav-fill'))return removeEventListener('scroll',f);var t=b.getBoundingClientRect().height,e=h.getBoundingClientRect().bottom,s=e<=(p.matches?t:0);if(g){b.toggleAttribute('data-nav-blend',e>t);g.style.opacity=e>t?'1':'0'}b.toggleAttribute('data-nav-past-hero',s);if(s)b.style.setProperty('--nav-surface','1');else b.style.removeProperty('--nav-surface')};f();addEventListener('scroll',f,{passive:true})}catch(e){}})()`
