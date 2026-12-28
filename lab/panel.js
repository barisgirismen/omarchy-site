// The lab's PR picker: a btop-style pane over the site. Loaded into every page
// by a one-line loader and served by lab.mjs at <site>/__lab/panel.js, next to
// its API. It lives in a shadow root, so the site's CSS can't reach it, but it
// wears the site's theme: the --t-* custom properties inherit through.
const API = new URL('.', import.meta.url).href.replace(/\/$/, '')
const KEY = 'omarchy-lab:'
/** The build this page came from (lab.mjs writes it into every page's head). */
const pageBuild = () => document.querySelector('meta[name="lab-build"]')?.content || null

// ---------------------------------------------------------- patching the page
//
// A click on a switch never waits for a build. Every PR's effect is already
// built twice over: the site with every PR on and with every PR on but that
// one, and master with and without it. The difference between such a pair is
// what that PR does, and it's applied to the page on screen at once: the
// sections (islands) it changes, its CSS rules, its text and attributes. All
// else stays as it is, running: a component the PR doesn't touch keeps its
// state, the music keeps playing.
//
// That's the PR's effect next to everything else being on (or off), so where
// two PRs change the same thing it can be a little off. So the exact build of
// the picked set is made too, and once it's ready the page is moved to it the
// same way, changing only what still differs: usually nothing.
//
// To patch against "what's on screen", the picker keeps the page as it would
// have been built - the page it loaded, with every patch made to it since -
// as a parsed document of its own (this.virtual). The live page has drifted
// from it in ways a patch has to leave alone: what scripts set at run time.

/** Island attributes that differ from build to build for the same island. */
const VOLATILE = new Set(['uid', 'prefix', 'server-render-time', 'client-render-time'])
/** Island attributes naming its scripts' files, whose names change with
 *  anything they import, even when the island's own code doesn't. */
const NAMED = new Set(['component-url', 'renderer-url', 'before-hydration-url'])
const kids = (node) => (node.localName === 'template' ? node.content.childNodes : node.childNodes)
const hash = (str) => {
  let a = 0x811c9dc5
  let b = 0x9747b28c ^ str.length
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    a = Math.imul(a ^ c, 16777619)
    b = Math.imul(b ^ c, 2246822519)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
const sigs = new WeakMap()
/** What a node is, as a short hash of it and everything in it. */
function sig(node) {
  let s = sigs.get(node)
  if (s) return s
  if (node.nodeType === 1) {
    const island = node.localName === 'astro-island'
    // Marked by the lab with what its code is: that, not its files' names,
    // says whether it changed (lab.mjs, markIslands).
    const marked = island && node.hasAttribute('data-lab-code')
    const attrs = [...node.attributes]
      .filter((a) => !(island && VOLATILE.has(a.name)) && !(marked && NAMED.has(a.name)))
      .map((a) => `${a.name}=${a.value}`)
      .sort()
      .join('\u0001')
    s = hash(`<${node.localName} ${attrs}>${[...kids(node)].map(sig).join(',')}`)
  } else if (node.nodeType === 3 || node.nodeType === 8) s = hash(`${node.nodeType}:${node.data}`)
  else s = String(node.nodeType)
  sigs.set(node, s)
  return s
}

/** Nodes the page adds to itself after loading, with nothing like them in the built HTML. */
const added = (node) =>
  node.nodeType === 1 && (node.localName === 'omarchy-lab' || node.id === 'astro-route-announcer')

const debug = (...a) => {
  try {
    if (sessionStorage.getItem('omarchy-lab:debug')) console.log('[lab patch]', ...a)
  } catch {}
}
const label = (n) =>
  n.nodeType === 1
    ? `<${n.localName}${n.id ? '#' + n.id : ''}${n.getAttribute('component-url') ? ' ' + n.getAttribute('component-url').split('/').pop() : ''}>`
    : `#${n.nodeType}`

/** A built node, made a node of `doc`: on the page, with its scripts
 *  recreated so they run; in the kept copy, as it is. */
function adopt(node, doc) {
  const live = doc.importNode(node, true)
  if (doc !== document) return live
  const scripts = live.nodeType === 1 ? (live.localName === 'script' ? [live] : [...live.querySelectorAll('script')]) : []
  for (const old of scripts) {
    const s = document.createElement('script')
    for (const a of old.attributes) s.setAttribute(a.name, a.value)
    s.textContent = old.textContent
    if (old === live) return s
    old.replaceWith(s)
  }
  return live
}

/** Take a node off the page, and let any islands in it unmount (Astro only
 *  does that itself on its next page change). */
function drop(node) {
  node.remove()
  if (node.nodeType !== 1 || node.ownerDocument !== document) return
  const islands = node.localName === 'astro-island' ? [node] : [...node.querySelectorAll('astro-island')]
  for (const island of islands) island.dispatchEvent(new CustomEvent('astro:unmount'))
}

const replace = (live, built, doc) => () => {
  if (doc === document) debug('replace', label(live))
  const next = adopt(built, doc)
  live.parentNode.insertBefore(next, live)
  drop(live)
}

const setAttrs = (live, base, target, ops) => {
  for (const name of new Set([...base.getAttributeNames(), ...target.getAttributeNames()])) {
    const was = base.getAttribute(name)
    const now = target.getAttribute(name)
    if (was !== now) ops.push(() => (now == null ? live.removeAttribute(name) : live.setAttribute(name, now)))
  }
}

/**
 * Plan the changes that take `live` the way `base` went to `target`. Where
 * `live` doesn't line up with `base` (another PR changed it), `loose` takes
 * the whole of it from `target` rather than give up.
 */
function plan(live, base, target, ops, doc, loose) {
  if (sig(base) === sig(target)) return true
  if (base.localName !== target.localName || /^(astro-island|script|style|template)$/.test(base.localName)) {
    ops.push(replace(live, target, doc))
    return true
  }
  setAttrs(live, base, target, ops)
  const B = [...kids(base)]
  const T = [...kids(target)]
  const L = [...kids(live)].filter((n) => !added(n))
  if (L.length !== B.length) {
    if (!loose || live.localName === 'body') return false
    ops.push(replace(live, target, doc))
    return true
  }
  let p = 0
  while (p < B.length && p < T.length && sig(B[p]) === sig(T[p])) p++
  let q = 0
  while (q < B.length - p && q < T.length - p && sig(B[B.length - 1 - q]) === sig(T[T.length - 1 - q])) q++
  const b = B.slice(p, B.length - q)
  const t = T.slice(p, T.length - q)
  const l = L.slice(p, L.length - q)
  if (b.length === t.length) {
    for (let i = 0; i < b.length; i++) {
      const [bn, tn, ln] = [b[i], t[i], l[i]]
      if (bn.nodeType === 1 && tn.nodeType === 1 && ln.nodeType === 1 && bn.localName === tn.localName && ln.localName === bn.localName) {
        if (!plan(ln, bn, tn, ops, doc, loose)) return false
      } else if (bn.nodeType === 3 && tn.nodeType === 3 && ln.nodeType === 3) ops.push(() => (ln.data = tn.data))
      else ops.push(replace(ln, tn, doc))
    }
  } else {
    const before = L[L.length - q] || null
    const parent = live.localName === 'template' ? live.content : live
    ops.push(() => {
      if (doc === document) debug('splice in', label(live), 'out', l.map(label).join(' '), 'in', t.map(label).join(' '))
      for (const n of l) drop(n)
      for (const n of t) parent.insertBefore(adopt(n, doc), before)
    })
  }
  return true
}

/** A stylesheet's top-level rules (an @media block is one), in order. */
function cssRules(text) {
  const out = []
  let depth = 0
  let start = 0
  let quote = null
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = null
      continue
    }
    if (c === '"' || c === "'") quote = c
    else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2)
      i = end < 0 ? text.length : end + 1
    } else if (c === '{') depth++
    else if (c === '}' && --depth === 0) {
      out.push(text.slice(start, i + 1).trim())
      start = i + 1
    } else if (c === ';' && depth === 0) {
      out.push(text.slice(start, i + 1).trim())
      start = i + 1
    }
  }
  const rest = text.slice(start).trim()
  if (rest) out.push(rest)
  return out.filter(Boolean)
}

/** `live`'s rules with what went from `base` to `target` done to them: the
 *  rules it dropped taken out, the ones it added put in after the rule they
 *  follow there. A changed rule is one of each. */
function cssPatch(live, base, target) {
  const tally = (rules) => rules.reduce((m, r) => m.set(r, (m.get(r) || 0) + 1), new Map())
  const [B, T] = [cssRules(base), cssRules(target)]
  const [inB, inT] = [tally(B), tally(T)]
  const gone = new Map([...inB].map(([r, n]) => [r, n - (inT.get(r) || 0)]).filter(([, n]) => n > 0))
  const kept = []
  for (const r of cssRules(live)) {
    if (gone.get(r) > 0) gone.set(r, gone.get(r) - 1)
    else kept.push(r)
  }
  const at = new Map()
  kept.forEach((r, i) => at.has(r) || at.set(r, i))
  const fresh = new Map([...inT].map(([r, n]) => [r, n - (inB.get(r) || 0)]).filter(([, n]) => n > 0))
  const after = new Map() // index in kept -> rules to put after it
  let last = -1
  for (const r of T) {
    if (fresh.get(r) > 0) {
      fresh.set(r, fresh.get(r) - 1)
      if (!after.has(last)) after.set(last, [])
      after.get(last).push(r)
    } else if (at.has(r)) last = at.get(r)
  }
  const out = [...(after.get(-1) || [])]
  kept.forEach((r, i) => out.push(r, ...(after.get(i) || [])))
  return out.join('\n')
}

/** A build's stylesheets by name (without the content hash), and inline styles. */
const sheetsOf = (doc) => {
  const links = new Map()
  for (const el of doc.head.querySelectorAll('link[rel="stylesheet"]')) {
    const href = el.getAttribute('href') || ''
    links.set(href.replace(/\.[\w-]{8}\.css$/, ''), href)
  }
  return { links, inline: [...doc.head.querySelectorAll('style')].map((el) => el.textContent) }
}
const cssText = new Map() // href -> Promise<text>
const fetchCss = (href) => {
  if (!cssText.has(href)) cssText.set(href, fetch(href).then((r) => (r.ok ? r.text() : '')))
  return cssText.get(href)
}

const storage = (area) => ({
  get(key, fallback) {
    try {
      const v = area().getItem(KEY + key)
      return v == null ? fallback : JSON.parse(v)
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      area().setItem(KEY + key, JSON.stringify(value))
    } catch {}
  },
})
const tab = storage(() => sessionStorage) // this tab's place in the picker
const prefs = storage(() => localStorage) // the picker's size, kept across tabs

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const base = (path) => path.split('/').pop()

function ago(iso) {
  if (!iso) return ''
  const m = (Date.now() - new Date(iso)) / 60000
  if (m < 1.5) return 'just now'
  if (m < 60) return `${Math.round(m)} min ago`
  if (m < 60 * 36) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} d ago`
}

const BUSY = {
  starting: 'Starting the site…',
  cloning: 'Cloning…',
  fetching: 'Fetching PRs…',
  composing: 'Applying…',
  applying: 'Applying…',
  building: 'Building…',
  installing: 'Installing packages…',
}

// Icons only where they're universal; everything else is a word.
const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`
const ICON = {
  search: svg('M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM14 14l-3.5-3.5'),
  close: svg('M4 4l8 8M12 4l-8 8'),
  expand: svg('M9 2h5v5M7 14H2V9M14 2 9.5 6.5M2 14l4.5-4.5'),
  shrink: svg('M10 2v4h4M6 14v-4H2M14 2l-4 4M2 14l4-4'),
  minimize: svg('M3 12h10'),
  refresh: svg('M13.5 6A6 6 0 0 0 2.5 5M2.5 10a6 6 0 0 0 11 1M2 2v3h3M14 14v-3h-3'),
}
// The review states, as tabs and as the words on a row.
const TABS = [
  ['all', 'All'],
  ['review', 'To review'],
  ['approved', 'Approved'],
  ['needs-work', 'Needs work'],
  ['declined', 'Declined'],
]
// How to see a PR whose change isn't simply on the page: [tag, explanation].
const SEE = {
  reload: ['on reload', 'Shows while the page loads: reload to see it'],
  hidden: ['not visible', 'Nothing changes on screen'],
}
const VERDICT_WORD = { approved: 'Approved', 'needs-work': 'Needs work', declined: 'Declined' }
const VERDICT_ACTION = { approved: 'Approve', 'needs-work': 'Needs work', declined: 'Decline' }
const VERDICT_KEY = { approved: 'a', 'needs-work': 'w', declined: 'x' }

const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.5;
  stroke-linecap: square; display: block; }

.ui {
  --bg: var(--t-bg, #1a1b26);
  --deep: var(--t-bg-deep, #13141c);
  --surface: var(--t-surface, #1f2230);
  --surface-2: var(--t-surface-2, #24283b);
  --line: var(--t-border-subtle, #24283b);
  --line-2: var(--t-border-strong, #414868);
  --text: var(--t-text, #c0caf5);
  --text-2: var(--t-text-secondary, #a9b1d6);
  --muted: var(--t-text-muted, #8b93b8);
  --brand: var(--t-brand-fill, var(--t-brand, #9ece6a));
  --brand-ink: var(--t-brand-ink, #0c0e10);
  --red: var(--color-tn-red, #f7768e);
  --yellow: var(--color-tn-yellow, #e0af68);
  --blue: var(--color-tn-blue, #7aa2f7);
  --v-approved: var(--t-brand, #9ece6a);
  --v-needs-work: var(--color-tn-yellow, #e0af68);
  --v-declined: var(--color-tn-red, #f7768e);
  --mono: var(--font-mono, 'JetBrains Mono Variable'), 'JetBrains Mono', ui-monospace, Menlo, monospace;
  --sans: var(--font-sans, 'Geist Variable'), 'Geist', system-ui, sans-serif;
  color: var(--text);
  font: 12px/1.5 var(--mono);
  -webkit-font-smoothing: antialiased;
}
button, input, textarea { font: inherit; color: inherit; border-radius: 0; }
button { cursor: pointer; background: none; border: 0; padding: 0; }
a { color: inherit; }
:focus-visible { outline: 1px solid var(--brand); outline-offset: -1px; }
.win:focus-visible { outline: none; }

/* The one signature: the pane's name set into its top rule, as btop draws it. */
.legend { position: absolute; top: -8px; left: 12px; display: flex; align-items: center; gap: 8px;
  height: 16px; padding: 0 6px; background: var(--bg); color: var(--text); font-size: 11px;
  line-height: 16px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.legend .count { color: var(--muted); }
.lamp { width: 6px; height: 6px; background: var(--line-2); flex: none; }
[data-tone="on"] .lamp { background: var(--brand); }
[data-tone="busy"] .lamp { background: var(--yellow); animation: blink .8s steps(2) infinite; }
[data-tone="bad"] .lamp { background: var(--red); }
@keyframes blink { to { visibility: hidden; } }

/* ---- minimized ---- */
.chip { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; display: flex; align-items: center; justify-content: center;
  gap: 8px; height: 32px; padding: 0 12px; background: var(--bg); border: 1px solid var(--line-2);
  font-variant-numeric: tabular-nums; box-shadow: 0 8px 24px rgb(0 0 0 / .3); }
.chip:hover { border-color: var(--brand); }
.chip .count { color: var(--muted); }

/* ---- the pane ---- */
.win { position: fixed; z-index: 2147483001; display: flex; flex-direction: column; background: var(--bg);
  border: 1px solid var(--line-2); box-shadow: 0 16px 48px rgb(0 0 0 / .35); }
.win[data-size="compact"] { right: 16px; bottom: 16px; width: 420px; height: min(580px, calc(100vh - 40px)); }
.win[data-size="full"] { top: 12px; right: 12px; bottom: 12px; width: min(520px, calc(100vw - 24px)); }
@media (max-width: 560px) {
  .win[data-size="compact"] { left: 8px; right: 8px; bottom: 8px; width: auto; height: 66vh; }
  .win[data-size="full"] { inset: 12px 8px 8px; width: auto; }
  .chip { right: 8px; bottom: 8px; }
}

.top { display: flex; align-items: center; gap: 4px; height: 44px; flex: none; padding: 6px 4px 0 12px; }
.find { flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0; height: 30px; padding: 0 8px;
  border: 1px solid var(--line); color: var(--muted); }
.find:focus-within { border-color: var(--brand); color: var(--text); }
.find input { flex: 1; min-width: 0; height: 100%; border: 0; outline: none; background: none; color: var(--text);
  font: 13px var(--sans); }
.find input::placeholder { color: var(--muted); }
.find input::-webkit-search-cancel-button { display: none; }
.ib { display: grid; place-items: center; width: 30px; height: 30px; flex: none; color: var(--muted); }
.ib:hover { color: var(--text); background: var(--surface); }
.back { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 8px 0 0; color: var(--text-2); }
.back:hover { color: var(--text); }
.top .grow { flex: 1; }
.gh { display: flex; align-items: center; height: 30px; padding: 0 10px; color: var(--text-2); text-decoration: none; font-size: 11px; }
.gh:hover { color: var(--text); background: var(--surface); }

.tabs { display: flex; gap: 16px; flex: none; padding: 0 12px; border-bottom: 1px solid var(--line);
  overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tabs button { position: relative; padding: 10px 0 9px; color: var(--muted); white-space: nowrap; font-size: 11px; }
.tabs button:hover { color: var(--text); }
.tabs button[aria-pressed="true"] { color: var(--text); }
.tabs button[aria-pressed="true"]::after { content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--brand); }
.tabs .n { margin-left: 5px; color: var(--muted); font-variant-numeric: tabular-nums; }

.scroll { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: var(--t-scroll-thumb, var(--line-2)) transparent; }

/* ---- the list, grouped by category ---- */
.group { position: sticky; top: 0; z-index: 1; display: flex; gap: 8px; padding: 14px 12px 6px;
  background: var(--bg); color: var(--muted); font-size: 11px; letter-spacing: .06em; text-transform: uppercase; }
.group .n { color: var(--line-2); }
.list { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: 10px; min-height: 34px; padding: 0 12px 0 6px; cursor: pointer; }
.row:hover { background: var(--surface); }
.row.cur { background: var(--surface-2); box-shadow: inset 2px 0 0 var(--brand); }
.num { width: 3ch; flex: none; text-align: right; color: var(--muted); font-variant-numeric: tabular-nums; }
.ttl { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  font: 13px/1.4 var(--sans); color: var(--text); }
.row[data-verdict="declined"] .ttl { color: var(--muted); }
.word { flex: none; font-size: 11px; color: var(--wc); }
.up { color: var(--muted); }
.area { color: var(--muted); }
.area::after { content: ' ·'; }
.see { flex: none; padding: 0 4px; border: 1px solid var(--line-2); color: var(--muted); font-size: 11px; }
.gh-title { margin-top: 4px; color: var(--muted); font-size: 12px; }
/* Served publicly, the switches are the visitor's own, but the review
   controls, which everyone shares, are read-only or hidden. */
:host([data-view-only]) [data-set-verdict], :host([data-view-only]) [data-set-category] { pointer-events: none; }
:host([data-view-only]) .cmp-go { display: none; }
:host([data-view-only]) .memo-field { pointer-events: none; }
/* read-only: a plain list, no switches to line up behind */
:host([data-view-only]) .row { padding-left: 12px; }
.foot .view-only { color: var(--muted); padding-right: 8px; }
/* A PR stacked on another sits under it: its title indented behind an elbow. */
.branch { display: inline-block; width: 9px; height: 7px; margin: 0 6px 0 calc((var(--depth) - 1) * 14px);
  border-left: 1px solid var(--line-2); border-bottom: 1px solid var(--line-2); vertical-align: 3px; }
.word.dim { opacity: .55; }
.empty { padding: 32px 12px; color: var(--muted); font: 13px var(--sans); }

/* the switch: a real checkbox laid over a drawn track */
.sw { position: relative; display: grid; place-items: center; width: 34px; height: 34px; flex: none; cursor: pointer; }
.sw input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
.track { position: relative; width: 26px; height: 14px; border: 1px solid var(--line-2); background: var(--deep); }
.track::after { content: ""; position: absolute; top: 2px; left: 2px; width: 8px; height: 8px; background: var(--muted); }
.sw input:checked + .track { background: var(--brand); border-color: var(--brand); }
.sw input:checked + .track::after { left: 14px; background: var(--brand-ink); }
.sw.auto input:checked + .track { background: var(--deep); }
.sw.auto input:checked + .track::after { background: var(--brand); }
.sw.bad input:checked + .track { background: var(--red); border-color: var(--red); }
.sw input:focus-visible + .track { outline: 1px solid var(--brand); outline-offset: 2px; }

/* ---- the status line ---- */
.foot { display: flex; align-items: center; gap: 2px; height: 36px; flex: none; padding: 0 4px 0 12px;
  border-top: 1px solid var(--line); color: var(--muted); font-size: 11px; }
.foot .st { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; }
.foot .tb { height: 28px; padding: 0 8px; color: var(--text-2); white-space: nowrap; }
.foot .tb:hover { color: var(--text); background: var(--surface); }
.foot .on-label { padding: 0 2px 0 8px; }
.foot .err { color: var(--red); text-decoration: underline; text-underline-offset: 2px; }
.error { margin: 0; padding: 10px 12px; max-height: 35%; overflow: auto; flex: none; border-top: 1px solid var(--red);
  color: var(--text); white-space: pre-wrap; font-size: 11px; }

/* ---- one PR ---- */
.detail { padding: 6px 12px 20px; }
.detail h2 { margin: 6px 0 6px; font: 500 16px/1.35 var(--sans); color: var(--text); }
.meta { color: var(--muted); font-size: 11px; }
.meta .add { color: var(--brand); } .meta .del { color: var(--red); }
.facts { margin: 10px 0 0; display: flex; flex-direction: column; gap: 2px; font: 12px/1.5 var(--sans); }
.fact.bad { color: var(--red); } .fact.ok { color: var(--blue); } .fact.dim { color: var(--muted); }

.label { margin: 18px 0 8px; color: var(--muted); font-size: 11px; letter-spacing: .06em; text-transform: uppercase;
  display: flex; justify-content: space-between; }
.label .when { text-transform: none; letter-spacing: 0; }
.onoff { display: flex; align-items: center; gap: 4px; margin-top: 14px; cursor: pointer; font: 13px var(--sans); color: var(--text-2); }
.onoff .sw { width: 30px; margin-left: -4px; }
.seg { display: flex; }
.seg button { flex: 1; height: 34px; border: 1px solid var(--line-2); margin-left: -1px; color: var(--text-2); font: 13px var(--sans); }
.seg button:first-child { margin-left: 0; }
.seg button:hover { color: var(--text); border-color: var(--vc, var(--text-2)); position: relative; }
.seg button[aria-pressed="true"] { background: var(--vc); border-color: var(--vc); color: var(--brand-ink); position: relative; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips button { height: 28px; padding: 0 10px; border: 1px solid var(--line); color: var(--muted); font: 12px var(--sans); }
.chips button:hover { color: var(--text); border-color: var(--line-2); }
.chips button[aria-pressed="true"] { color: var(--text); border-color: var(--text-2); background: var(--surface-2); }
.chips.guess button[aria-pressed="true"] { border-style: dashed; }
.notes-box { border: 1px solid var(--line-2); }
.notes-box:focus-within { border-color: var(--brand); }
.notes-box textarea { display: block; width: 100%; min-height: 120px; resize: vertical; border: 0; outline: none;
  padding: 10px; background: none; color: var(--text); font: 13px/1.55 var(--sans); }
.notes-box textarea::placeholder { color: var(--muted); }

details { margin-top: 18px; border-top: 1px solid var(--line); }
details > summary { list-style: none; display: flex; justify-content: space-between; padding: 12px 0 0; cursor: pointer;
  color: var(--muted); font-size: 11px; letter-spacing: .06em; text-transform: uppercase; }
details > summary::-webkit-details-marker { display: none; }
details > summary::after { content: "+"; }
details[open] > summary::after { content: "–"; }
details > summary:hover { color: var(--text); }
details > .inner { padding-top: 10px; }

.md { font: 13px/1.6 var(--sans); color: var(--text-2); overflow-wrap: anywhere; }
.md > :first-child { margin-top: 0; } .md > :last-child { margin-bottom: 0; }
.md h1, .md h2, .md h3, .md h4 { font: 500 13px/1.4 var(--sans); color: var(--text); margin: 16px 0 6px; }
.md p, .md ul, .md ol { margin: 0 0 10px; }
.md ul, .md ol { padding-left: 18px; }
.md strong { color: var(--text); font-weight: 500; }
.md img { max-width: 100%; height: auto; border: 1px solid var(--line); }
.md table { display: block; overflow-x: auto; border-collapse: collapse; margin: 0 0 10px; font-size: 12px; }
.md th, .md td { border: 1px solid var(--line); padding: 4px 8px; text-align: left; }
.md code { font: 11.5px var(--mono); background: var(--surface-2); padding: 1px 4px; }
.md pre { background: var(--deep); padding: 8px 10px; overflow-x: auto; }
.md pre code { background: none; padding: 0; }
.md blockquote { margin: 0 0 10px; padding-left: 10px; border-left: 2px solid var(--line-2); }
.md a { color: var(--blue); }

.lines { list-style: none; margin: 0; padding: 0; font-size: 11px; }
.lines li { display: flex; gap: 8px; padding: 2px 0; }
.lines .path { flex: 1; min-width: 0; overflow-wrap: anywhere; color: var(--muted); }
.lines .path b { font-weight: 400; color: var(--text); }
.lines .add { color: var(--brand); } .lines .del { color: var(--red); }
.lines code { color: var(--muted); }
.lines .msg { color: var(--text-2); font: 12px var(--sans); }
.more { color: var(--muted); font-size: 11px; margin: 4px 0 0; }

/* ---- see it ---- */
.places { display: flex; flex-direction: column; border: 1px solid var(--line); }
.place { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; text-align: left; border-top: 1px solid var(--line); }
.place:first-child { border-top: 0; }
.place:hover { background: var(--surface); }
.place .what { display: flex; justify-content: space-between; gap: 10px; font: 13px var(--sans); color: var(--text); }
.place .what span:last-child { font: 11px var(--mono); color: var(--muted); }
.place .how { font: 12px/1.45 var(--sans); color: var(--muted); }
.cmp-go { margin-top: 8px; width: 100%; height: 34px; border: 1px solid var(--brand); color: var(--brand); font: 13px var(--sans); }
.cmp-go:hover { background: var(--brand); color: var(--brand-ink); }

/* ---- comparing: shots over the live page, and a bar to drive them ---- */
.layer { position: fixed; inset: 0; z-index: 2147482998; pointer-events: none; }
.layer img { position: absolute; inset: 0; width: 100vw; height: 100vh; display: block; }
.layer .before { clip-path: inset(0 calc(100% - var(--split, 50%)) 0 0); }
.layer .handle { position: absolute; top: 0; bottom: 0; left: var(--split, 50%); width: 24px; margin-left: -12px;
  pointer-events: auto; cursor: ew-resize; touch-action: none; }
.layer .handle::before { content: ""; position: absolute; top: 0; bottom: 0; left: 11px; width: 2px; background: var(--brand); }
.layer .handle::after { content: "before  ·  after"; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
  padding: 4px 8px; white-space: pre; background: var(--brand); color: var(--brand-ink); font: 11px var(--mono); }
.layer .tag { position: absolute; top: 12px; left: 12px; padding: 4px 8px; background: var(--bg); border: 1px solid var(--line-2);
  color: var(--text); font: 11px var(--mono); }
.box { position: absolute; outline: 2px solid var(--yellow); outline-offset: 2px;
  background: color-mix(in srgb, var(--yellow) 10%, transparent); }
.cmp-bar { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 2147483000;
  display: flex; align-items: center; gap: 2px; max-width: calc(100vw - 32px); height: 40px; padding: 0 4px 0 12px;
  background: var(--bg); border: 1px solid var(--line-2); box-shadow: 0 8px 24px rgb(0 0 0 / .3); white-space: nowrap; }
.cmp-bar .who { color: var(--text); margin-right: 8px; }
.cmp-bar .seg2 { display: flex; margin-right: 8px; }
.cmp-bar .seg2 button { height: 28px; padding: 0 10px; border: 1px solid var(--line-2); margin-left: -1px; color: var(--text-2); font: 12px var(--sans); }
.cmp-bar .seg2 button[aria-pressed="true"] { background: var(--surface-2); color: var(--text); border-color: var(--text-2); position: relative; }
.cmp-bar .msg { color: var(--muted); font-size: 11px; overflow: hidden; text-overflow: ellipsis; max-width: 360px; margin-right: 6px; }
.cmp-bar .hold { height: 28px; padding: 0 10px; border: 1px solid var(--brand); color: var(--brand); font: 12px var(--sans); margin-right: 6px; }
.cmp-bar .hold:active, .cmp-bar .hold.down { background: var(--brand); color: var(--brand-ink); }
.hl { position: fixed; z-index: 2147482999; pointer-events: none; outline: 2px solid var(--brand); outline-offset: 4px;
  transition: opacity .4s; }
.hl span { position: absolute; top: -28px; left: -4px; padding: 2px 8px; background: var(--brand); color: var(--brand-ink);
  font: 11px var(--mono); white-space: nowrap; }

/* Touch screens: 44 px targets, 16 px field text so iOS doesn't zoom. */
@media (pointer: coarse) {
  .find input, .notes-box textarea { font-size: 16px; }
  .chip { height: 44px; }
  .top { height: 56px; }
  .find, .ib, .back, .gh { height: 44px; }
  .ib { width: 44px; }
  .tabs button { padding: 14px 0 13px; }
  .row { min-height: 48px; }
  .sw { width: 44px; height: 44px; }
  .foot { height: 48px; }
  .foot .tb { height: 44px; }
  .seg button, .chips button { height: 44px; }
  .cmp-bar { height: 52px; }
  .cmp-bar .seg2 button, .cmp-bar .hold { height: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  [data-tone="busy"] .lamp { animation: none; }
  .hl { transition: none; }
}
`

class OmarchyLab extends HTMLElement {
  constructor() {
    super()
    this.root = this.attachShadow({ mode: 'open' })
    this.state = null
    this.selection = null // a choice not yet sent
    this.pages = new Map() // "<build>|<path>" -> Promise<Document>
    this.virtual = null // the page as it would have been built (see "patching the page")
    this.cssLive = new Map() // stylesheet name -> the text patched onto the page
    this.exact = pageBuild() // the build the page is exactly, when it is one
    // A new page (the site's own navigation, or a swap): start from it.
    document.addEventListener('astro:after-swap', () => {
      this.virtual = null
      this.cssLive.clear()
      this.exact = pageBuild()
    })
    this.peeks = new Map() // "<numbers>" -> Promise<{ commit, ready }>
    this.sendTimer = null
    this.pollTimer = null
    this.details = new Map()
    this.loading = new Set()
    this.drafts = new Map() // notes typed but not yet saved
    this.saveTimers = new Map()
    this.visible = []
    this.size = prefs.get('size', 'min') // 'min' | 'compact' | 'full'
    this.lastOpen = prefs.get('lastOpen', 'compact')
    this.view = tab.get('view', null) // null for the list, or a PR number
    this.filter = tab.get('filter', '')
    this.show = tab.get('tab', 'all') // one of TABS
    this.cursor = tab.get('cursor', null) // the PR the keyboard is on
    this.errorOpen = false
    // Comparing: the PR, the mode, and the latest shots for the view on screen.
    this.cmp = tab.get('cmp', null) // { n, mode: 'changes' | 'slider' | 'flip', split }
    this.shots = null
    this.root.innerHTML = `
      <style>${CSS}</style>
      <div class="ui">
        <button class="chip" title="PRs (Alt+P)"><span class="lamp"></span>PRs<span class="count"></span></button>
        <section class="win" aria-label="Fork PRs" tabindex="-1" hidden>
          <div class="legend"><span class="lamp"></span><span class="name">PRs</span><span class="count"></span></div>
          <div class="top"></div>
          <div class="tabs" role="group" aria-label="Show"></div>
          <div class="scroll"></div>
          <pre class="error" hidden></pre>
          <div class="foot"></div>
        </section>
        <div class="layer" hidden><img class="after" alt=""><img class="before" alt=""><div class="boxes"></div><div class="handle" hidden></div><div class="tag" hidden></div></div>
        <div class="cmp-bar" hidden></div>
        <div class="hl" hidden><span></span></div>
      </div>`
    this.$ = (sel) => this.root.querySelector(sel)

    this.$('.chip').addEventListener('click', () => this.resize(this.lastOpen))
    addEventListener('resize', () => this.fitGrid())
    const top = this.$('.top')
    top.addEventListener('click', (e) => this.onTop(e))
    top.addEventListener('input', (e) => {
      if (!e.target.matches('.find input')) return
      tab.set('filter', (this.filter = e.target.value))
      this.render()
    })
    this.$('.tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]')
      if (!b) return
      tab.set('tab', (this.show = b.dataset.tab))
      this.render()
    })
    this.$('.foot').addEventListener('click', (e) => this.onFoot(e))
    const scroll = this.$('.scroll')
    scroll.addEventListener('change', (e) => {
      const n = Number(e.target.closest('[data-toggle]')?.dataset.toggle)
      if (n) this.toggle(n, e.target.checked)
    })
    scroll.addEventListener('click', (e) => this.onScroll(e))
    const point = (e) => {
      const n = Number(e.target.closest?.('[data-toggle]')?.dataset.toggle)
      if (n) this.prefetch(n)
    }
    scroll.addEventListener('pointerover', point)
    scroll.addEventListener('focusin', point)
    scroll.addEventListener('focusin', (e) => {
      // Tabbing onto a row's switch moves the keyboard cursor there, so Enter opens it.
      const row = e.target.closest('.row[data-n]')
      if (!row) return
      this.setCursor(Number(row.dataset.n))
      for (const r of scroll.querySelectorAll('.row.cur')) r.classList.remove('cur')
      row.classList.add('cur')
    })
    scroll.addEventListener('input', (e) => {
      if (e.target.matches('textarea.memo-field')) this.typeNotes(this.view, e.target.value)
    })
    scroll.addEventListener(
      'blur',
      (e) => {
        if (e.target.matches?.('textarea.memo-field')) this.flushNotes(this.view)
      },
      true,
    )
    scroll.addEventListener('scroll', () => {
      if (this.view == null) tab.set('listScroll', scroll.scrollTop)
    })
    // Keys pressed in the picker are the picker's: outside the shadow root they
    // look like keys pressed on the page, where "/" opens the site's search and
    // "t" its theme picker. Alt+P stays global.
    for (const type of ['keydown', 'keyup', 'keypress'])
      this.addEventListener(type, (e) => {
        if (e.altKey && e.code === 'KeyP') return
        e.stopPropagation()
        const typing = e.composedPath()[0]?.matches?.('textarea, input:not([type="checkbox"])')
        if (type !== 'keypress' && !typing && this.compareKey(e)) return
        if (type === 'keydown') this.onKey(e)
      })
    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.code === 'KeyP') {
        e.preventDefault()
        this.resize(this.size === 'min' ? this.lastOpen : 'min')
      }
    })
    this.wireCompare()
  }

  connectedCallback() {
    if (!this.pollTimer) this.poll()
    // Arrived from a "See it" place on another page: point at it, then compare.
    // Or from the review feed's "Try it live": ?lab-goto=<n>.<place>.
    const asked = new URLSearchParams(location.search).get('lab-goto')
    const fromFeed = asked && /^\d+\.\d+$/.test(asked) ? { n: Number(asked.split('.')[0]), i: Number(asked.split('.')[1]) } : null
    if (fromFeed) {
      const u = new URL(location.href)
      u.searchParams.delete('lab-goto')
      history.replaceState(history.state, '', u)
    }
    const pending = fromFeed || tab.get('goto', null)
    if (pending) {
      tab.set('goto', null)
      setTimeout(() => this.arrive(pending), 700)
    }
  }

  // ---------------------------------------------------------- opening and moving

  resize(size) {
    const opening = this.size === 'min' && size !== 'min'
    const hadFocus = !!this.root.activeElement
    if (opening && document.activeElement !== this) this.returnFocus = document.activeElement
    this.size = size
    prefs.set('size', size)
    if (size !== 'min') prefs.set('lastOpen', (this.lastOpen = size))
    this.drawn = null
    this.render()
    // Focus follows the pane: into it when it opens, back where it came from when it closes.
    if (opening) this.$('.win').focus({ preventScroll: true })
    else if (size === 'min' && hadFocus) {
      if (this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true })
      else this.$('.chip').focus({ preventScroll: true })
    }
  }

  go(n) {
    const from = this.view
    const hadFocus = !!this.root.activeElement
    this.view = n
    tab.set('view', n)
    if (n != null) this.setCursor(n)
    this.render()
    this.$('.scroll').scrollTop = n == null ? tab.get('listScroll', 0) : 0
    if (n == null) this.$(`.row[data-n="${from}"]`)?.scrollIntoView({ block: 'nearest' })
    // The control that was pressed is gone: keep the keyboard in the pane.
    if (hadFocus) this.$('.win').focus({ preventScroll: true })
  }

  setCursor(n) {
    this.cursor = n
    tab.set('cursor', n)
  }

  onKey(e) {
    if (!this.state || this.size === 'min') return
    const target = e.composedPath()[0]
    const typing = target?.matches?.('textarea, input:not([type="checkbox"])')
    if (e.key === 'Escape') {
      e.preventDefault()
      if (typing && target.matches('.find input') && this.filter) {
        tab.set('filter', (this.filter = ''))
        target.value = ''
        return this.render()
      }
      // Out of the field, but still in the pane, so the next Escape goes back.
      if (typing) return this.$('.win').focus({ preventScroll: true })
      return this.view != null ? this.go(null) : this.resize('min')
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return
    const key = e.key.toLowerCase()
    // A focused switch answers Space itself.
    if (key === ' ' && target?.matches?.('input[type="checkbox"]')) return
    if (this.view == null && ['arrowdown', 'j', 'arrowup', 'k'].includes(key)) {
      e.preventDefault()
      const rows = this.visible.map((pr) => pr.number)
      if (!rows.length) return
      const at = rows.indexOf(this.cursor)
      const step = key === 'arrowdown' || key === 'j' ? 1 : -1
      this.setCursor(rows[at < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, at + step))])
      this.render()
      this.$('.row.cur')?.scrollIntoView({ block: 'nearest' })
      return
    }
    if (key === '/') {
      e.preventDefault()
      if (this.view != null) this.go(null)
      return this.$('.find input')?.focus()
    }
    const n = this.view ?? this.cursor
    const pr = this.state.prs.find((p) => p.number === n)
    if (!pr) return
    if (key === ' ') {
      e.preventDefault()
      this.toggle(n, !this.status(pr).checked)
    } else if (key === 'enter' && this.view == null) {
      e.preventDefault()
      this.go(n)
    } else if (key === 'backspace' && this.view != null) {
      e.preventDefault()
      this.go(null)
    } else if (key === 'a' || key === 'w' || key === 'x') {
      e.preventDefault()
      const verdict = { a: 'approved', w: 'needs-work', x: 'declined' }[key]
      this.setVerdict(n, verdict)
    }
  }

  setVerdict(n, verdict) {
    const review = this.state.reviews[n] || {}
    this.saveReview(n, { verdict: review.verdict === verdict ? null : verdict })
  }

  onTop(e) {
    const b = e.target.closest('button')
    if (!b) return
    const act = b.dataset.act
    if (act === 'size') this.resize(this.size === 'full' ? 'compact' : 'full')
    if (act === 'min') this.resize('min')
    if (act === 'back') this.go(null)
    if (act === 'clear') {
      tab.set('filter', (this.filter = ''))
      this.render()
      this.$('.find input')?.focus()
    }
  }

  onFoot(e) {
    if (e.target.closest('.err')) {
      this.errorOpen = !this.errorOpen
      return this.render()
    }
    const act = e.target.closest('[data-act]')?.dataset.act
    const s = this.state
    if (!act || !s) return
    // Every open PR, including any opened later: no pick of your own.
    if (act === 'all') this.choose(null)
    if (act === 'approved') this.choose(s.prs.filter((p) => s.reviews[p.number]?.verdict === 'approved').map((p) => p.number))
    if (act === 'none') this.choose([])
    if (act === 'refresh') this.post('/api/refresh')
  }

  onScroll(e) {
    if (e.target.closest('[data-toggle]')) return
    const place = e.target.closest('[data-place]')
    if (place) return this.goPlace(this.view, Number(place.dataset.place))
    if (e.target.closest('[data-compare]')) return this.startCompare(this.view)
    const set = e.target.closest('[data-set-verdict], [data-set-category]')
    if (set) {
      if (set.dataset.setVerdict) this.setVerdict(this.view, set.dataset.setVerdict)
      else this.saveReview(this.view, { category: set.dataset.setCategory })
      return
    }
    const row = e.target.closest('.row[data-n]')
    if (row) this.go(Number(row.dataset.n))
  }

  // ---------------------------------------------------------- talking to the lab

  async post(path, body) {
    try {
      const res = await fetch(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
      })
      this.update(await res.json())
    } catch {
      this.update(null)
    }
  }

  async poll() {
    clearTimeout(this.pollTimer)
    try {
      const res = await fetch(API + '/api/state.json', { cache: 'no-store' })
      // Served publicly, what everyone shares is the owner's (lab.mjs).
      const viewOnly = window.__omarchyLabStatic === 1 || res.headers.get('x-lab-view-only') === '1'
      if (viewOnly !== this.viewOnly) {
        this.viewOnly = viewOnly
        this.toggleAttribute('data-view-only', viewOnly)
        this.drawn = null
      }
      this.update(res.ok ? await res.json() : null)
    } catch {
      this.update(null)
    }
    const busy = !this.state || this.state.job.phase !== 'idle' || this.selection
    this.pollTimer = setTimeout(() => this.poll(), window.__omarchyLabStatic === 1 ? 300000 : busy ? 700 : 2500)
  }

  update(state) {
    const before = this.state?.commit
    this.state = state
    this.render()
    // Each combination of PRs is its own build of the site. Once the one
    // picked here is ready, and it isn't the one on screen, swap to it.
    if (state?.ready && state.commit && !this.selection && !this.cmp && state.commit !== this.exact) this.serial(() => this.correct(state.commit))
    // The site changed under a comparison: shoot it again.
    if (!this.cmp || !state) return
    const retry = !this.shots && !this.asking && !this.cmp.error
    if (this.cmp.waiting || retry || state.commit !== before) this.compareTick()
  }

  // ---------------------------------------------------------- reviewing

  async saveReview(n, change) {
    if (this.viewOnly) return
    const reviews = this.state.reviews
    reviews[n] = { ...reviews[n], ...change, guessed: 'category' in change ? false : reviews[n]?.guessed }
    if ('verdict' in change) reviews[n].stale = false
    this.render()
    try {
      const res = await fetch(`${API}/api/review/${n}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
      })
      const saved = await res.json()
      if (!res.ok) throw new Error(saved.error)
      if (this.state) this.state.reviews[n] = saved
      this.savedNote(n, 'Saved')
    } catch (err) {
      this.savedNote(n, `Not saved: ${err.message}`)
    }
    this.render()
  }

  typeNotes(n, text) {
    if (this.viewOnly) return
    this.drafts.set(n, text)
    this.savedNote(n, 'Saving…')
    clearTimeout(this.saveTimers.get(n))
    this.saveTimers.set(n, setTimeout(() => this.flushNotes(n), 700))
  }

  flushNotes(n) {
    if (this.viewOnly) return
    clearTimeout(this.saveTimers.get(n))
    if (!this.drafts.has(n)) return
    const text = this.drafts.get(n)
    this.drafts.delete(n)
    if (text !== (this.state?.reviews[n]?.notes ?? '')) this.saveReview(n, { notes: text })
    else this.savedNote(n, 'Saved')
  }

  /** The notes label's corner, written directly so typing never redraws the field. */
  savedNote(n, text) {
    const el = this.root.querySelector(`.detail[data-n="${n}"] .when`)
    if (el) el.textContent = text
  }

  notesText(n) {
    return this.drafts.get(n) ?? this.state?.reviews[n]?.notes ?? ''
  }

  // ---------------------------------------------------------- choosing PRs

  current() {
    return this.selection ?? this.state?.selected ?? []
  }

  ancestors(n) {
    const map = new Map(this.state.prs.map((p) => [p.number, p]))
    const out = []
    for (let p = map.get(n)?.parent; p; p = map.get(p)?.parent) out.push(p)
    return out
  }

  descendants(n) {
    const out = new Set()
    let grew = true
    while (grew) {
      grew = false
      for (const p of this.state.prs)
        if ((p.parent === n || out.has(p.parent)) && !out.has(p.number)) {
          out.add(p.number)
          grew = true
        }
    }
    return out
  }

  /** Put the picked build's page in place of this one, at the same scroll.
   *  The site's own page router does it, the way it goes between its pages:
   *  it fetches the page (now from the picked build, which the selection
   *  cookie says) and swaps it in with a crossfade, no reload. What it keeps
   *  from page to page (the header, the music) would stay the old build's,
   *  so that's let go first. Where the router isn't there, or doesn't take
   *  it up, the page loads again instead. */
  // ---------------------------------------------------------- showing a pick

  /** One page change at a time, in the order they were asked for. */
  serial(fn) {
    const run = (this.chain || Promise.resolve()).then(fn, fn)
    this.chain = run.catch((err) => console.warn('[lab]', err))
    return run
  }

  /** A build's page as built, parsed; fetched once. */
  pageDoc(commit, path) {
    if (window.__omarchyLabStatic === 1) return Promise.reject(new Error('A static copy has no builds to read'))
    const key = `${commit}|${path}`
    if (!this.pages.has(key)) {
      const p = fetch(`${API}/api/page?build=${commit}&path=${encodeURIComponent(path)}&v=4`)
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`No page for ${commit.slice(0, 8)}`))))
        .then((html) => new DOMParser().parseFromString(html, 'text/html'))
      p.catch(() => this.pages.delete(key))
      this.pages.set(key, p)
      if (this.pages.size > 40) this.pages.delete(this.pages.keys().next().value)
    }
    return this.pages.get(key)
  }

  /** The page as it would have been built: the one this page loaded from,
   *  with every patch made to it since. */
  async kept() {
    if (!this.virtual) this.virtual = (await this.pageDoc(pageBuild(), location.pathname)).cloneNode(true)
    return this.virtual
  }

  /** Which build a pick would be; asked once per pick. */
  peek(next) {
    if (this.viewOnly) return Promise.reject(new Error('read-only'))
    const key = [...next].sort((a, b) => a - b).join('.')
    if (!this.peeks.has(key)) {
      const p = fetch(`${API}/api/peek`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selected: next }),
      }).then((r) => r.json())
      p.then((r) => r.ready || this.peeks.delete(key)).catch(() => this.peeks.delete(key))
      this.peeks.set(key, p)
    }
    return this.peeks.get(key)
  }

  /** Two picks built ahead that differ only by `n` (and what's stacked on
   *  it): every PR on with and without it, or master without and with it,
   *  whichever is nearer what's picked now. From the first to the second is
   *  what turning `n` on or off does. */
  pairFor(n, on) {
    const all = this.state.prs.map((p) => p.number)
    const off = new Set([n, ...this.descendants(n)])
    const mostlyOn = this.current().length * 2 >= all.length
    const withIt = mostlyOn ? all : [n]
    const without = mostlyOn ? all.filter((x) => !off.has(x)) : []
    return on ? [without, withIt] : [withIt, without]
  }

  /** Change the page the way `base` went to `target`: exactly (the page
   *  then is `target`'s, the kept copy being `base`), or not (a PR's effect,
   *  carried over from a pair built ahead). False if it can't be done. */
  async apply(base, target, exact) {
    const virtual = await this.kept()
    // The page's own scripts run once; a patch can't take back what the old
    // ones did. The exact build swaps the page if they changed.
    const scripts = (doc) => [...doc.querySelectorAll('head script')].map(sig).sort().join()
    if (exact && scripts(base) !== scripts(target)) return false
    const ops = []
    const vops = []
    setAttrs(document.documentElement, base.documentElement, target.documentElement, ops)
    setAttrs(virtual.documentElement, base.documentElement, target.documentElement, vops)
    if (!plan(document.body, base.body, target.body, ops, document, !exact)) return false
    if (!plan(virtual.body, base.body, target.body, vops, virtual, !exact)) return false
    const css = await this.cssPlan(base, target, virtual, exact)
    // Hold the page where it is: swapping a block out for its new self would
    // otherwise have the browser's scroll anchoring chase whatever moved.
    const y = scrollY
    const root = document.documentElement
    const anchor = root.style.overflowAnchor
    root.style.overflowAnchor = 'none'
    for (const op of ops) op()
    for (const op of vops) op()
    css()
    if (base.title !== target.title) document.title = target.title
    scrollTo({ top: y, behavior: 'instant' })
    requestAnimationFrame(() => {
      scrollTo({ top: y, behavior: 'instant' })
      root.style.overflowAnchor = anchor
    })
    return true
  }

  /** The stylesheet changes from `base` to `target`, as a function that makes
   *  them. Not exactly, rule by rule, onto what's on screen; exactly, the
   *  target's sheets as they are. Written in as style blocks of the page's
   *  own, so they apply in the same frame as the rest of the change. */
  async cssPlan(base, target, virtual, exact) {
    const [b, t] = [sheetsOf(base), sheetsOf(target)]
    const changes = []
    for (const name of new Set([...b.links.keys(), ...t.links.keys()])) {
      const [bh, th] = [b.links.get(name), t.links.get(name)]
      if (bh === th && !(exact && this.cssLive.has(name))) continue
      const shown =
        document.head.querySelector(`style[data-lab-css="${window.CSS.escape(name)}"]`) ||
        [...document.head.querySelectorAll('link[rel="stylesheet"]')].find(
          (el) => (el.getAttribute('href') || '').replace(/\.[\w-]{8}\.css$/, '') === name,
        )
      const [bt, tt] = await Promise.all([bh ? fetchCss(bh) : '', th ? fetchCss(th) : ''])
      let next = tt
      if (!exact) {
        const now = this.cssLive.has(name)
          ? this.cssLive.get(name)
          : shown?.localName === 'link'
            ? await fetchCss(shown.getAttribute('href'))
            : ''
        next = cssPatch(now, bt, tt)
      }
      changes.push(() => {
        const el = document.createElement('style')
        el.dataset.labCss = name
        el.textContent = next
        if (shown) shown.replaceWith(el)
        else document.head.append(el)
        this.cssLive.set(name, next)
        const kept = [...virtual.head.querySelectorAll('link[rel="stylesheet"]')].find(
          (el) => (el.getAttribute('href') || '').replace(/\.[\w-]{8}\.css$/, '') === name,
        )
        if (kept && th) kept.setAttribute('href', th)
      })
    }
    // Inline style blocks: the ones that went, out; the ones that came, in.
    const gone = b.inline.filter((x) => !t.inline.includes(x))
    const came = t.inline.filter((x) => !b.inline.includes(x))
    if (gone.length || came.length)
      changes.push(() => {
        for (const doc of [document, virtual]) {
          for (const text of gone) [...doc.head.querySelectorAll('style:not([data-lab-css])')].find((el) => el.textContent === text)?.remove()
          for (const text of came) {
            const el = doc.createElement('style')
            el.textContent = text
            doc.head.append(el)
          }
        }
      })
    return () => changes.forEach((change) => change())
  }

  /** Turning a PR on or off, at once: its effect, from a pair built ahead. */
  async flip([from, to]) {
    const [f, t] = await Promise.all([this.peek(from), this.peek(to)])
    if (!f.ready || !t.ready) return // not built ahead (just updated): the exact build will come
    const path = location.pathname
    const [base, target] = await Promise.all([this.pageDoc(f.commit, path), this.pageDoc(t.commit, path)])
    if (location.pathname !== path) return
    await this.serial(() => this.apply(base, target, false))
  }

  /** Move the page to `commit`'s build exactly, changing what still differs. */
  async correct(commit) {
    // A static copy is the one build there is: nothing to move the page to.
    if (window.__omarchyLabStatic === 1) return
    if (commit === this.exact) return
    const path = location.pathname
    let done = false
    try {
      const target = await this.pageDoc(commit, path)
      const virtual = await this.kept()
      if (location.pathname === path) done = await this.apply(virtual, target, true)
    } catch (err) {
      console.warn('[lab] patch failed, swapping the page instead', err)
    }
    if (done) {
      this.exact = commit
      document.querySelector('meta[name="lab-build"]')?.setAttribute('content', commit)
      this.virtual = (await this.pageDoc(commit, path)).cloneNode(true)
    } else this.swap()
  }

  /** Pointed at a switch: get what turning it would need ready, so a click is instant. */
  async prefetch(n) {
    if (!this.state || this.viewOnly) return
    const on = !this.status(this.state.prs.find((p) => p.number === n) || { number: n }).checked
    const path = location.pathname
    try {
      this.kept().catch(() => {})
      const looks = [...this.pairFor(n, on), this.nextAfter(n, on)].map((pick) => this.peek(pick))
      for (const look of looks)
        look.then(({ commit, ready }) => ready && this.pageDoc(commit, path).catch(() => {})).catch(() => {})
    } catch {}
  }

  swap() {
    if (this.swapping) return
    this.swapping = true
    const url = new URL(location.href)
    url.searchParams.delete('lab-build')
    const y = Math.round(scrollY)
    const hard = () => {
      try {
        sessionStorage.setItem(KEY + 'swap', JSON.stringify({ path: url.pathname + url.search, y, at: Date.now() }))
      } catch {}
      location.replace(url.href)
    }
    if (!document.querySelector('meta[name="astro-view-transitions-enabled"]')) return hard()
    for (const el of document.querySelectorAll('[data-astro-transition-persist]'))
      if (el.dataset.astroTransitionPersist !== 'plausible') el.removeAttribute('data-astro-transition-persist')
    let started = false
    document.addEventListener('astro:before-preparation', () => (started = true), { once: true })
    document.addEventListener(
      'astro:after-swap',
      () => {
        scrollTo(0, y)
        this.swapping = false
      },
      { once: true },
    )
    const link = document.createElement('a')
    link.href = url.href
    link.dataset.astroHistory = 'replace'
    link.hidden = true
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => started || hard(), 400)
  }

  /** The pick after turning `n` on or off. */
  nextAfter(n, on) {
    let next = this.current().filter((x) => x !== n)
    if (on) next.push(n)
    else {
      // Turning a PR off also turns off the PRs stacked on it.
      const above = this.descendants(n)
      next = next.filter((x) => !above.has(x))
    }
    return next
  }

  toggle(n, on) {
    if (this.viewOnly) return
    const next = this.nextAfter(n, on)
    const pair = this.pairFor(n, on)
    this.choose(next)
    // At once: the exact build if it's made, else the PR's effect from a pair
    // built ahead (and the exact build follows). Never waiting on a build.
    this.peek(next)
      .then(({ commit, ready }) => (ready ? this.serial(() => this.correct(commit)) : this.flip(pair)))
      .catch(() => this.flip(pair))
  }

  /** Pick these PRs, or with `null`, every open PR (and any opened later). */
  choose(next) {
    if (this.viewOnly) return
    const all = next === null
    this.selection = all ? this.state.prs.map((p) => p.number) : next
    this.render()
    clearTimeout(this.sendTimer)
    this.sendTimer = setTimeout(async () => {
      const sent = this.selection
      await this.post('/api/selection', { selected: all ? null : sent })
      if (this.selection === sent) this.selection = null
      this.poll()
    }, 120)
  }

  /** What a PR's switch shows, and why. */
  status(pr) {
    const s = this.state
    const chosen = this.current()
    const settled = this.selection == null
    const on = chosen.includes(pr.number)
    const neededBy = s.prs.filter((p) => chosen.includes(p.number) && this.ancestors(p.number).includes(pr.number))
    const auto = !on && neededBy.length > 0
    return {
      checked: on || auto,
      auto,
      neededBy,
      skipped: settled ? s.skipped[pr.number] : null,
      resolved: settled ? s.resolved?.[pr.number] : null,
    }
  }

  switchHtml(pr, st, label) {
    // Read-only (lab.mjs): every PR is on, and there's nothing to switch.
    if (this.viewOnly) return ''
    const cls = st.skipped && st.checked ? ' bad' : st.auto ? ' auto' : ''
    const title = st.skipped && st.checked
      ? 'On, but not applied'
      : st.auto
        ? `On for #${st.neededBy.map((p) => p.number).join(', #')}, which is stacked on it`
        : st.checked
          ? 'On'
          : 'Off'
    return `<label class="sw${cls}" data-toggle="${pr.number}" title="${esc(title)}">
      <input type="checkbox" ${st.checked ? 'checked' : ''} aria-label="${esc(label)}"><span class="track"></span></label>`
  }

  // ---------------------------------------------------------- drawing

  /**
   * Lays the chip and the compact pane on the hero's pixel grid, as the
   * site's music card is: whole cells tall and wide, their right edge two
   * columns in from the window's right edge, and their foot on the music
   * card's line: two rows up from the hero's bottom border, or elsewhere
   * from the window's bottom edge, where the row that edge cuts counts as
   * one of the two if it's at least half a cell (see fitMusicCard). The site publishes the columns' pitch (--pxc-fit,
   * the width shared out, so often a fraction over a whole px) and the
   * rows' height (--pxr-fit); every line is on the whole device px the
   * field draws it on. Without them, or on a phone, they keep their plain
   * offsets.
   */
  fitGrid() {
    const chip = this.$('.chip')
    const win = this.$('.win')
    for (const el of [chip, win])
      for (const prop of ['right', 'bottom', 'width', 'height']) el.style[prop] = ''
    const root = document.documentElement
    const cs = getComputedStyle(root)
    const dpr = window.devicePixelRatio || 1
    const pitch = parseFloat(cs.getPropertyValue('--pxc-fit')) * dpr
    const cell = Math.round(parseFloat(cs.getPropertyValue('--pxr-fit') || cs.getPropertyValue('--pxc-fit')) * dpr)
    if (!(pitch > 0) || !(cell > 0) || !matchMedia('(width >= 40rem)').matches) return
    const across = Math.round(root.clientWidth * dpr)
    const high = Math.round(root.clientHeight * dpr)
    const px = (n) => `${n / dpr}px`
    // Column lines counted from the right edge: the field's columns run
    // edge to edge, so line k from the right is the window less k columns.
    const fromRight = (k) => across - Math.round(across - k * pitch)
    const right = px(fromRight(2))
    // On a hero the window's height, its rows run whole down to its bottom
    // border (the site keeps the last ones steady for the music card), so
    // the foot is two of them up from that border, as the card's is.
    const hero = document.querySelector('[data-hero-sentinel]')
    const box = hero?.getBoundingClientRect()
    const cut = high % cell
    const bottom =
      hero && box && Math.abs(box.height * dpr - high) < 1
        ? `${(parseFloat(getComputedStyle(hero).borderBottomWidth) || 0) + (2 * cell) / dpr}px`
        : px(cut + (cut * 2 >= cell ? 1 : 2) * cell)
    // As many whole columns as `cssPx` needs, from the second line in.
    const wide = (cssPx, up) => {
      const n = (up ? Math.ceil : Math.floor)((cssPx * dpr) / pitch - (up ? 0.01 : 0))
      return fromRight(2 + n) - fromRight(2)
    }
    const tall = (cssPx) => Math.floor((cssPx * dpr) / cell) * cell
    if (!chip.hidden) {
      chip.style.right = right
      chip.style.bottom = bottom
      chip.style.height = px(3 * cell)
      chip.style.width = px(wide(chip.getBoundingClientRect().width, true))
    }
    if (!win.hidden && win.dataset.size === 'compact') {
      win.style.right = right
      win.style.bottom = bottom
      win.style.width = px(wide(win.getBoundingClientRect().width, false))
      win.style.height = px(tall(win.getBoundingClientRect().height))
    }
  }

  render() {
    const s = this.state
    const open = this.size !== 'min'
    const chip = this.$('.chip')
    const win = this.$('.win')
    win.hidden = !open
    win.dataset.size = this.size
    const busy = !!s && (s.job.phase !== 'idle' || this.selection != null)
    const tone = !s || s.error ? 'bad' : busy ? 'busy' : s.applied.length ? 'on' : 'off'
    const count = s ? (this.viewOnly ? `${s.applied.length}` : `${s.applied.length} on`) : 'offline'

    chip.dataset.tone = tone
    chip.querySelector('.count').textContent = count
    chip.hidden = open || !!this.cmp
    this.fitGrid()
    if (!open) return

    const legend = this.$('.legend')
    legend.dataset.tone = tone
    legend.querySelector('.count').textContent = s ? (this.viewOnly ? `${s.applied.length}` : `${s.applied.length} of ${s.prs.length} on`) : ''

    this.renderTop()
    this.renderTabs()
    this.renderFoot(s, tone, busy)
    const error = this.$('.error')
    error.hidden = !(s?.error && this.errorOpen)
    error.textContent = s?.error || ''

    if (!s) return this.paint('<p class="empty">Waiting for the lab…</p>')
    if (this.view == null) this.paint(this.renderList())
    else this.paintDetail(this.view)
  }

  renderTop() {
    const top = this.$('.top')
    const full = this.size === 'full'
    const tail = `<button class="ib" data-act="size" aria-label="${full ? 'Smaller' : 'Full height'}" title="${full ? 'Smaller' : 'Full height'}">${full ? ICON.shrink : ICON.expand}</button>
      <button class="ib" data-act="min" aria-label="Minimize" title="Minimize (Alt+P)">${ICON.minimize}</button>`
    let html
    if (this.view != null) {
      const pr = this.state?.prs.find((p) => p.number === this.view)
      html = `<button class="back" data-act="back">← All PRs</button><span class="grow"></span>
        ${pr ? `<a class="gh" href="${esc(pr.url)}" target="_blank" rel="noopener">GitHub ↗</a>` : ''}${tail}`
    } else {
      html = `<label class="find">${ICON.search}<input type="search" placeholder="Search" spellcheck="false" aria-label="Search PRs"></label>
        <button class="ib" data-act="clear" aria-label="Clear search" title="Clear search" ${this.filter ? '' : 'hidden'}>${ICON.close}</button>${tail}`
    }
    // The search field is never redrawn while it's there, so it keeps its caret.
    const mode = this.view != null ? 'detail' : 'list'
    if (top.dataset.mode !== mode || (mode === 'detail' && top.dataset.html !== html)) {
      top.innerHTML = html
      top.dataset.html = html
      top.dataset.mode = mode
      const input = top.querySelector('.find input')
      if (input) input.value = this.filter
    } else if (mode === 'list') {
      top.querySelector('[data-act="clear"]').hidden = !this.filter
      const size = top.querySelector('[data-act="size"]')
      size.innerHTML = full ? ICON.shrink : ICON.expand
      size.title = full ? 'Smaller' : 'Full height'
      size.setAttribute('aria-label', size.title)
    }
  }

  renderTabs() {
    const s = this.state
    const tabs = this.$('.tabs')
    tabs.hidden = !s || this.view != null
    if (tabs.hidden) return
    const count = (id) =>
      s.prs.filter((p) => {
        const v = s.reviews[p.number]?.verdict
        return id === 'all' || (id === 'review' ? !v : v === id)
      }).length
    const html = TABS.map(
      ([id, label]) => `<button data-tab="${id}" aria-pressed="${this.show === id}">${label}<span class="n">${count(id)}</span></button>`,
    ).join('')
    if (tabs.dataset.html !== html) {
      tabs.innerHTML = html
      tabs.dataset.html = html
    }
  }

  renderFoot(s, tone, busy) {
    const foot = this.$('.foot')
    const text = !s
      ? 'Can’t reach the lab'
      : this.selection
        ? 'Applying…'
        : busy
          ? BUSY[s.job.phase] || 'Working…'
          : s.applied.length
            ? `master + ${s.applied.length} PR${s.applied.length === 1 ? '' : 's'}`
            : 'master'
    const notApplied = s ? Object.keys(s.skipped).length : 0
    const html = `<span class="st" data-tone="${tone}"><span class="lamp"></span>${esc(text)}${
      notApplied && !busy ? ` · <span style="color: var(--red)">${notApplied} not applied</span>` : ''
    }</span>
      ${s?.error ? `<button class="tb err">${this.errorOpen ? 'Hide error' : 'Error'}</button>` : ''}
      ${
        s && !this.viewOnly
          ? `<span class="on-label">On:</span>
             <button class="tb" data-act="approved" title="Show the site with exactly the approved PRs">Approved</button>
             <button class="tb" data-act="all" title="Turn every PR on, and any opened later">All</button>
             <button class="tb" data-act="none" title="Turn every PR off">None</button>
             <button class="ib" data-act="refresh" aria-label="Fetch PRs again" title="Fetch the PRs from GitHub again">${ICON.refresh}</button>`
          : ''
      }`
    if (foot.dataset.html !== html) {
      foot.innerHTML = html
      foot.dataset.html = html
    }
  }

  /** Swap the scrolling content only when it changed, keeping a focused switch focused. */
  paint(html) {
    if (html === this.drawn) return
    const scroll = this.$('.scroll')
    const focused = this.root.activeElement?.closest?.('.row[data-n]')?.dataset.n
    const top = scroll.scrollTop
    scroll.innerHTML = html
    scroll.scrollTop = top
    this.drawn = html
    if (focused) scroll.querySelector(`.row[data-n="${focused}"] input`)?.focus({ preventScroll: true })
  }

  // ---------------------------------------------------------- the list

  matches(pr) {
    const verdict = this.state.reviews[pr.number]?.verdict
    if (this.show === 'review' && verdict) return false
    if (this.show !== 'all' && this.show !== 'review' && verdict !== this.show) return false
    const q = this.filter.trim().toLowerCase()
    if (!q) return true
    const d = this.details.get(pr.number)
    const name = this.nameOf(pr)
    return [`#${pr.number}`, name.area, name.text, pr.title, pr.head, this.notesText(pr.number), ...(d?.files || []).map((f) => f.path)]
      .join('\n')
      .toLowerCase()
      .includes(q)
  }

  renderList() {
    const s = this.state
    // Newest first, by when each PR was opened, so an older upstream PR sits
    // below the fork's newer ones rather than leading on its larger number.
    const opened = (p) => Date.parse(p.createdAt || '') || 0
    const order = (a, b) => opened(b) - opened(a) || b.number - a.number
    const prs = [...s.prs].sort(order).filter((pr) => this.matches(pr))
    // Every PR sits in its own category. One stacked on another PR of the
    // same category is listed right under it, indented; one whose parent is
    // in another category (or filtered out) stays at the top level and says
    // what it's on ("on #44"), so the dependency is still plain.
    const listed = new Map(prs.map((p) => [p.number, p]))
    const cat = (p) => s.reviews[p.number]?.category
    const parentOf = (p) =>
      p.parent && listed.has(p.parent) && p.parent !== p.number && cat(listed.get(p.parent)) === cat(p) ? p.parent : null
    const children = new Map()
    for (const p of prs) {
      const up = parentOf(p)
      if (up) children.set(up, [...(children.get(up) || []), p])
    }
    const depth = new Map()
    const tree = (p, d, out) => {
      if (depth.has(p.number)) return out
      depth.set(p.number, d)
      out.push(p)
      for (const c of children.get(p.number) || []) tree(c, d + 1, out)
      return out
    }
    const roots = prs.filter((p) => !parentOf(p))
    // Grouped under each category, in the order the categories are listed.
    const groups = s.categories
      .map((c) => [
        c,
        roots
          .filter((p) => s.reviews[p.number]?.category === c.id)
          .flatMap((p) => tree(p, 0, [])),
      ])
      .filter(([, list]) => list.length)
    this.depth = depth
    this.visible = groups.flatMap(([, list]) => list)
    if (!this.visible.length)
      return `<p class="empty">${this.filter ? 'Nothing matches.' : this.show === 'review' ? 'Everything is reviewed.' : 'Nothing here yet.'}</p>`
    return groups
      .map(
        ([c, list]) => `<div class="group">${esc(c.label)}<span class="n">${list.length}</span></div>
        <ul class="list">${list.map((pr) => this.rowHtml(pr)).join('')}</ul>`,
      )
      .join('')
  }

  rowHtml(pr) {
    const s = this.state
    const st = this.status(pr)
    const review = s.reviews[pr.number] || {}
    // One word at most, the one that matters most.
    const word =
      st.skipped && st.checked
        ? `<span class="word" style="--wc: var(--red)">Not applied</span>`
        : review.verdict
          ? `<span class="word${review.stale ? ' dim' : ''}" style="--wc: var(--v-${review.verdict})" title="${review.stale ? 'Given before the latest commits' : ''}">${VERDICT_WORD[review.verdict]}</span>`
          : ''
    const name = this.nameOf(pr)
    return `<li class="row${this.cursor === pr.number ? ' cur' : ''}" data-n="${pr.number}" data-verdict="${review.verdict || ''}" title="${esc(pr.title)}">
      ${this.switchHtml(pr, st, `#${pr.number} ${name.area ? `${name.area}: ` : ''}${name.text}`)}
      <span class="num">${pr.number}</span>
      <span class="ttl">${this.depth?.get(pr.number) ? `<span class="branch" style="--depth:${this.depth.get(pr.number)}" aria-hidden="true"></span>` : pr.parent ? `<span class="up">on #${pr.parent} · </span>` : ''}${pr.upstream ? '<span class="up">omacom · </span>' : ''}${this.nameHtml(name, false)}</span>
      ${this.seeHtml(name.see)}
      ${word}
    </li>`
  }

  /** A PR's name in plain words, from labels.json: where on the site, what
   *  you'll see, and whether it only shows on a reload or not at all. The
   *  GitHub title stands in for any PR without one. */
  nameOf(pr) {
    const l = this.state.labels?.[pr.number]
    return l ? { area: l.area || '', text: l.text || pr.title, see: l.see || '' } : { area: '', text: pr.title, see: '' }
  }

  nameHtml({ area, text, see }, tag = true) {
    return `${area ? `<span class="area">${esc(area)}</span> ` : ''}${esc(text)}${tag ? this.seeHtml(see, ' ') : ''}`
  }

  /** The 'on reload' / 'not visible' tag, kept out of the title on a row
   *  so a long name truncates before the tag does. */
  seeHtml(see, before = '') {
    const tag = SEE[see]
    return tag ? `${before}<span class="see" title="${esc(tag[1])}">${esc(tag[0])}</span>` : ''
  }

  // ---------------------------------------------------------- one PR

  /** The notes field is made once per PR and never redrawn, so typing keeps its caret. */
  paintDetail(n) {
    const parts = this.renderDetail(n)
    if (typeof parts === 'string') return this.paint(parts)
    const scroll = this.$('.scroll')
    let page = scroll.querySelector(`.detail[data-n="${n}"]`)
    if (!page) {
      const review = this.state.reviews[n] || {}
      scroll.innerHTML = `<div class="detail" data-n="${n}">
        <div class="d-top"></div>
        <div class="label"><span>Notes</span><span class="when">${review.updatedAt ? `Saved ${ago(review.updatedAt)}` : ''}</span></div>
        <div class="notes-box"><textarea class="memo-field" placeholder="What did you see?" spellcheck="true" aria-label="Notes on #${n}"></textarea></div>
        <div class="d-rest"></div>
      </div>`
      page = scroll.firstElementChild
      page.querySelector('textarea').value = this.notesText(n)
    }
    this.drawn = null
    for (const [sel, html] of [
      ['.d-top', parts.top],
      ['.d-rest', parts.rest],
    ]) {
      const el = page.querySelector(sel)
      if (el.dataset.html !== html) {
        // Keep the folds the reader opened or closed.
        const open = [...el.querySelectorAll('details')].map((d) => d.open)
        el.innerHTML = html
        el.dataset.html = html
        el.querySelectorAll('details').forEach((d, i) => {
          if (open[i] != null) d.open = open[i]
        })
      }
    }
    const field = page.querySelector('textarea')
    if (this.root.activeElement !== field && !this.drafts.has(n) && field.value !== this.notesText(n))
      field.value = this.notesText(n)
  }

  renderDetail(n) {
    const s = this.state
    const pr = s.prs.find((p) => p.number === n)
    if (!pr) return `<p class="empty">#${n} isn’t open any more.</p>`
    const st = this.status(pr)
    const review = s.reviews[n] || {}
    const d = this.details.get(n)
    if (!d || (d.headSha && d.headSha !== pr.headSha)) this.loadDetail(n)

    const nums = (list) => list.map((c) => `#${c.number}`).join(', ')
    const files = (list) => list.slice(0, 2).map(base).join(', ') + (list.length > 2 ? '…' : '')
    const facts = []
    if (st.skipped?.reason === 'conflict' && st.checked)
      facts.push(['bad', `Not applied: clashes with ${st.skipped.with.length ? nums(st.skipped.with) : 'the PRs on'} in ${files(st.skipped.files)}.`])
    if (st.skipped?.reason === 'parent' && st.checked) facts.push(['bad', `Not applied: #${st.skipped.parent} under it isn’t.`])
    if (st.resolved) facts.push(['ok', `Its clash with ${st.resolved.with.length ? nums(st.resolved.with) : 'other PRs'} is resolved.`])
    if (st.auto) facts.push(['dim', `On because ${nums(st.neededBy)} is stacked on it.`])
    else if (pr.parent) facts.push(['dim', `Stacked on #${pr.parent}.`])
    if (review.stale) facts.push(['bad', 'New commits since your verdict.'])

    const verdicts = s.verdicts
      .map(
        (v) =>
          `<button data-set-verdict="${v.id}" style="--vc: var(--v-${v.id})" aria-pressed="${review.verdict === v.id}" title="${VERDICT_ACTION[v.id]} (${VERDICT_KEY[v.id]})">${VERDICT_ACTION[v.id]}</button>`,
      )
      .join('')
    const cats = s.categories
      .map((c) => `<button data-set-category="${c.id}" aria-pressed="${review.category === c.id}">${esc(c.label)}</button>`)
      .join('')

    const top = `
      <h2>${this.nameHtml(this.nameOf(pr))}</h2>
      ${this.nameOf(pr).area ? `<div class="gh-title">${esc(pr.title)}</div>` : ''}
      <div class="meta">${pr.upstream ? `${esc(pr.repo)} ` : ''}#${pr.number} · ${esc(pr.head)} · <span class="add">+${pr.additions ?? '?'}</span> <span class="del">−${pr.deletions ?? '?'}</span> · ${ago(pr.updatedAt)}</div>
      ${facts.length ? `<div class="facts">${facts.map(([k, text]) => `<div class="fact ${k}">${esc(text)}</div>`).join('')}</div>` : ''}
      ${this.viewOnly ? '' : `<label class="onoff" data-toggle="${pr.number}">
        ${this.switchHtml(pr, st, `#${pr.number} on the site`).replace(/^<label/, '<span').replace(/<\/label>$/, '</span>').replace(' data-toggle=', ' data-x=')}
        ${st.checked ? 'On the site' : 'Off the site'}
      </label>`}
      ${this.placesHtml(pr, st)}
      <div class="label"><span>Verdict</span></div>
      <div class="seg" role="group" aria-label="Verdict">${verdicts}</div>
      <div class="label"><span>Category${review.guessed ? ' · guessed' : ''}</span></div>
      <div class="chips${review.guessed ? ' guess' : ''}" role="group" aria-label="Category">${cats}</div>`

    const loading = '<p class="more">Loading…</p>'
    const shown = (d?.files || []).slice(0, 300)
    const rest = `
      <details open><summary>Description</summary><div class="inner">
        ${d ? `<div class="md">${d.bodyHtml || '<p>No description.</p>'}</div>` : loading}
      </div></details>
      <details><summary>Files${d ? ` · ${d.files.length}` : ''}</summary><div class="inner">
        ${
          d
            ? `<ul class="lines">${shown
                .map((f) => {
                  const cut = f.path.lastIndexOf('/') + 1
                  return `<li><span class="path">${esc(f.path.slice(0, cut))}<b>${esc(f.path.slice(cut))}</b></span><span class="add">+${f.additions}</span><span class="del">−${f.deletions}</span></li>`
                })
                .join('')}</ul>${d.files.length > shown.length ? `<p class="more">and ${d.files.length - shown.length} more</p>` : ''}`
            : loading
        }
      </div></details>
      <details><summary>Commits${d ? ` · ${d.commits.length}` : ''}</summary><div class="inner">
        ${
          d
            ? `<ul class="lines">${d.commits.map((c) => `<li><code>${c.sha.slice(0, 7)}</code><span class="msg">${esc(c.message.split('\n')[0])}</span></li>`).join('')}</ul>`
            : loading
        }
      </div></details>`
    return { top, rest }
  }

  // ---------------------------------------------------------- see it

  placesHtml(pr, st) {
    const places = this.state.where?.[pr.number] || []
    const list = places
      .map(
        (p, i) => `<button class="place" data-place="${i}">
          <span class="what"><span>${esc(p.label)}</span><span>${esc(p.path)}</span></span>
          ${p.how ? `<span class="how">${esc(p.how)}</span>` : ''}
        </button>`,
      )
      .join('')
    return `<div class="label"><span>See it</span></div>
      ${list ? `<div class="places">${list}</div>` : ''}
      <button class="cmp-go" data-compare>${st.checked ? 'Compare before and after here' : 'Turn on and compare here'}</button>`
  }

  /** Go to one of a PR's places: here if it's this page, else load it and carry on there. */
  goPlace(n, i) {
    const place = this.state.where?.[n]?.[i]
    if (!place) return
    const here = (p) => p.replace(/\/+$/, '') || '/'
    if (here(location.pathname) === here(place.path)) return this.arrive({ n, i })
    tab.set('goto', { n, i })
    location.assign(place.path)
  }

  arrive({ n, i }) {
    const place = this.state?.where?.[n]?.[i]
    if (!this.state) return setTimeout(() => this.arrive({ n, i }), 400)
    if (!place) return
    this.resize('min')
    const el = document.querySelector(place.selector)
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      this.point(el, place.label)
    }
    this.startCompare(n, place)
  }

  /** Outline an element on the page for a moment. */
  point(el, label) {
    const hl = this.$('.hl')
    const r = el.getBoundingClientRect()
    Object.assign(hl.style, { left: `${r.left}px`, top: `${Math.max(4, r.top)}px`, width: `${r.width}px`, height: `${Math.min(r.height, innerHeight - 8)}px`, opacity: 1 })
    hl.firstElementChild.textContent = label
    hl.hidden = false
    clearTimeout(this.hlTimer)
    this.hlTimer = setTimeout(() => {
      hl.style.opacity = 0
      this.hlTimer = setTimeout(() => (hl.hidden = true), 400)
    }, 2200)
  }

  // ---------------------------------------------------------- comparing

  wireCompare() {
    const bar = this.$('.cmp-bar')
    bar.addEventListener('click', (e) => {
      const mode = e.target.closest('[data-mode]')?.dataset.mode
      if (mode) this.setMode(mode)
      if (e.target.closest('[data-act="stop"]')) this.stopCompare()
      if (e.target.closest('[data-act="pr"]')) {
        const n = this.cmp.n
        this.stopCompare()
        this.go(n)
      }
    })
    const hold = (on) => this.hold(on)
    bar.addEventListener('pointerdown', (e) => e.target.closest('.hold') && hold(true))
    addEventListener('pointerup', () => this.holding && hold(false))
    // Hold B anywhere to see before; Escape ends the comparison. Keys pressed
    // on the page come here; keys pressed in the picker come through onKey.
    document.addEventListener('keydown', (e) => {
      if (!e.target.closest?.('input, textarea, [contenteditable]')) this.compareKey(e)
    })
    document.addEventListener('keyup', (e) => this.compareKey(e))
    // The divider follows the pointer.
    const handle = this.$('.layer .handle')
    handle.addEventListener('pointerdown', (e) => {
      handle.setPointerCapture(e.pointerId)
      const move = (ev) => {
        this.cmp.split = Math.max(0, Math.min(100, (ev.clientX / innerWidth) * 100))
        this.$('.layer').style.setProperty('--split', `${this.cmp.split}%`)
      }
      const up = () => {
        handle.removeEventListener('pointermove', move)
        tab.set('cmp', this.cmp)
      }
      handle.addEventListener('pointermove', move)
      handle.addEventListener('pointerup', up, { once: true })
    })
    // Shots are of one view: hide them while it moves, shoot again once it rests.
    const moved = () => {
      if (!this.cmp) return
      this.shots = null
      this.drawCompare()
      clearTimeout(this.restTimer)
      this.restTimer = setTimeout(() => this.compareTick(), 450)
    }
    addEventListener('scroll', moved, { passive: true })
    addEventListener('resize', moved)
    document.addEventListener('astro:after-swap', moved)
    if (this.cmp) setTimeout(() => this.compareTick(), 600)
  }

  hold(on) {
    if (!this.cmp || this.cmp.mode !== 'flip' || this.holding === on) return
    this.holding = on
    this.drawCompare()
  }

  /** B and Escape while comparing. True when the key was the comparison's. */
  compareKey(e) {
    if (!this.cmp || e.metaKey || e.ctrlKey || e.altKey) return false
    if (e.key === 'b' || e.key === 'B') {
      if (e.type === 'keyup') this.hold(false)
      else {
        if (this.cmp.mode !== 'flip') this.setMode('flip')
        this.hold(true)
      }
      return true
    }
    if (e.key === 'Escape' && e.type === 'keydown' && this.size === 'min') {
      this.stopCompare()
      return true
    }
    return false
  }

  startCompare(n, place) {
    if (this.viewOnly) return
    const pr = this.state?.prs.find((p) => p.number === n)
    if (!pr) return
    this.cmp = { n, mode: this.cmp?.mode || 'changes', split: this.cmp?.split ?? 50, how: place?.how || '' }
    tab.set('cmp', this.cmp)
    if (!this.status(pr).checked) {
      this.cmp.waiting = true
      this.toggle(n, true)
    }
    this.shots = null
    this.resize('min')
    this.compareTick()
  }

  stopCompare() {
    const n = this.cmp?.n
    this.cmp = null
    this.shots = null
    tab.set('cmp', null)
    this.drawCompare()
    if (n != null && this.size === 'min') {
      this.view = n
      tab.set('view', n)
      this.resize(this.lastOpen)
    }
  }

  setMode(mode) {
    this.cmp.mode = mode
    tab.set('cmp', this.cmp)
    this.drawCompare()
  }

  viewNow() {
    const url = new URL(location.href)
    url.searchParams.delete('lab-off')
    return {
      path: url.pathname + url.search,
      width: innerWidth,
      height: innerHeight,
      scrollY: Math.round(scrollY),
      dpr: Math.min(2, devicePixelRatio || 1),
      theme: document.documentElement.dataset.theme || '',
    }
  }

  /** Ask the lab for shots of the view on screen, unless it's busy or the PR isn't in yet. */
  async compareTick() {
    const s = this.state
    const cmp = this.cmp
    if (!cmp || !s) return this.drawCompare()
    if (s.job.phase !== 'idle' || this.selection) return this.drawCompare()
    if (!s.applied.includes(cmp.n)) {
      cmp.error = cmp.waiting ? `#${cmp.n} couldn’t be applied (it clashes), so there’s no after to show.` : `#${cmp.n} is off.`
      return this.drawCompare()
    }
    cmp.waiting = false
    cmp.error = null
    const view = this.viewNow()
    const key = JSON.stringify([cmp.n, s.commit, view])
    if (this.shots?.key === key || this.asking === key) return
    this.asking = key
    this.drawCompare()
    try {
      const res = await fetch(`${API}/api/compare/${cmp.n}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(view),
      })
      const out = await res.json()
      if (this.asking !== key || this.cmp !== cmp) return
      if (!res.ok) throw new Error(out.error)
      // Only show them if the reader is still looking at the same view.
      if (JSON.stringify([cmp.n, this.state.commit, this.viewNow()]) === key) {
        const img = (name) => `${API}/api/shot/${name}`
        await Promise.all([out.before, out.after].map((name) => new Promise((ok) => {
          const i = new Image()
          i.onload = i.onerror = ok
          i.src = img(name)
        })))
        this.shots = { key, before: img(out.before), after: img(out.after), boxes: out.boxes }
      }
    } catch (err) {
      cmp.error = err.message
    } finally {
      if (this.asking === key) this.asking = null
      this.drawCompare()
    }
  }

  drawCompare() {
    const cmp = this.cmp
    const layer = this.$('.layer')
    const bar = this.$('.cmp-bar')
    layer.hidden = bar.hidden = !cmp
    if (!cmp) return
    const shots = this.shots
    const mode = cmp.mode
    layer.style.setProperty('--split', `${cmp.split ?? 50}%`)
    const before = layer.querySelector('.before')
    const after = layer.querySelector('.after')
    const showShots = shots && mode !== 'changes'
    if (shots) {
      if (before.getAttribute('src') !== shots.before) before.src = shots.before
      if (after.getAttribute('src') !== shots.after) after.src = shots.after
    }
    after.hidden = !showShots
    before.hidden = !showShots || (mode === 'flip' && !this.holding)
    before.style.clipPath = mode === 'slider' ? '' : 'none'
    layer.querySelector('.handle').hidden = !(shots && mode === 'slider')
    const tag = layer.querySelector('.tag')
    tag.hidden = !(shots && mode === 'flip')
    tag.textContent = this.holding ? 'before' : 'after · hold B for before'
    layer.querySelector('.boxes').innerHTML =
      shots && mode === 'changes'
        ? shots.boxes.map((b) => `<div class="box" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"></div>`).join('')
        : ''

    const pr = this.state?.prs.find((p) => p.number === cmp.n)
    const count = shots?.boxes.length
    const msg = cmp.error
      ? cmp.error
      : !shots
        ? this.asking || cmp.waiting
          ? cmp.waiting ? `Turning #${cmp.n} on…` : 'Taking before and after… (the first one takes longer)'
          : 'Waiting…'
        : count
          ? `${count} change${count === 1 ? '' : 's'} on screen`
          : `No visible change on screen${cmp.how ? ` · ${cmp.how}` : ''}`
    const modes = [
      ['changes', 'Changes'],
      ['slider', 'Slider'],
      ['flip', 'Flip'],
    ]
      .map(([id, label]) => `<button data-mode="${id}" aria-pressed="${mode === id}">${label}</button>`)
      .join('')
    const html = `<button class="who" data-act="pr" title="${esc(pr ? [this.nameOf(pr).area, this.nameOf(pr).text].filter(Boolean).join(': ') : '')}">#${cmp.n}</button>
      <span class="seg2" role="group" aria-label="Compare mode">${modes}</span>
      ${mode === 'flip' && shots ? `<button class="hold${this.holding ? ' down' : ''}">Hold for before</button>` : ''}
      <span class="msg" title="${esc(msg)}">${esc(msg)}</span>
      <button class="ib" data-act="stop" aria-label="Stop comparing" title="Stop comparing (Esc)">${ICON.close}</button>`
    if (bar.dataset.html !== html) {
      bar.innerHTML = html
      bar.dataset.html = html
    }
  }

  async loadDetail(n) {
    if (this.loading.has(n)) return
    this.loading.add(n)
    try {
      // A static copy has them as files (combined-tools, scripts/details.mjs).
      const res = await fetch(`${API}/api/pr/${n}${window.__omarchyLabStatic === 1 ? '.json' : ''}`)
      const d = await res.json()
      this.details.set(n, res.ok ? d : { headSha: '', bodyHtml: `<p>${esc(d.error)}</p>`, files: [], commits: [] })
    } catch {
      const pr = this.state?.prs.find((p) => p.number === n)
      const link = pr ? ` <a href="${esc(pr.url)}" target="_blank" rel="noopener">Read it on GitHub</a>` : ''
      this.details.set(n, { headSha: '', bodyHtml: `<p>Couldn’t load this.${link}</p>`, files: [], commits: [] })
    } finally {
      this.loading.delete(n)
    }
    if (this.view === n) this.render()
  }
}

if (!customElements.get('omarchy-lab')) customElements.define('omarchy-lab', OmarchyLab)
const lab = document.querySelector('omarchy-lab') || document.createElement('omarchy-lab')
const mount = () => {
  if (!lab.isConnected) document.body.appendChild(lab)
}
mount()
// The site swaps the page body on navigation; put the picker back each time.
document.addEventListener('astro:after-swap', mount)
