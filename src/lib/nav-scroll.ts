/**
 * Runs right after the page's HTML, on a page that opens on a hero (home,
 * 404), and keeps the bar's hero state true to the scroll until the header
 * island takes it over.
 *
 * The server always draws the bar blended over the top of the hero. On a
 * reload partway down, the router puts the page back where it was, and it
 * does so with the page's smooth scroll, running down from the top - so the
 * hero leaves from under the bar while the header island is still loading,
 * and until then the bar stayed see-through, with its labels left to the
 * blended copy over whatever had scrolled in behind (on a light theme, no
 * labels at all). This writes the same attributes, property and ghost
 * opacity the island's paint does, from the same measurements, on every
 * scroll, and stops at the island's first paint (the only writer of
 * --nav-fill), so hydration finds the bar as it already is. A client-side
 * navigation re-runs it with the island already live, which it leaves alone.
 */
export const navScrollInitScript = `(function(){try{var b=document.querySelector('header>div'),h=document.querySelector('[data-hero-sentinel]');if(!b||!h||!b.closest('astro-island[ssr]'))return;var p=matchMedia('(max-width: 767.98px)');var f=function(){if(b.style.getPropertyValue('--nav-fill'))return removeEventListener('scroll',f);var t=b.getBoundingClientRect().height,e=h.getBoundingClientRect().bottom,c=e>t,s=e<=(p.matches?t:0),g=document.querySelector('[data-nav-ghost]');b.toggleAttribute('data-nav-blend',c);b.toggleAttribute('data-nav-past-hero',s);if(s)b.style.setProperty('--nav-surface','1');else b.style.removeProperty('--nav-surface');if(g)g.style.opacity=c?'1':'0'};f();addEventListener('scroll',f,{passive:true})}catch(e){}})()`
