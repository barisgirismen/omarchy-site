// Adds the PR panel to every page of a built site, as the lab does to the
// pages it serves (lab.mjs, LOADER), marked as a static copy so the panel
// is read-only and checks the state rarely. Pages that only redirect are
// left alone.
//
//   node inject.mjs <dist/client>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const LOADER =
  `<script>window.__omarchyLabStatic=1;(()=>{if(window.__omarchyLab||/[?&]lab-off(=|&|$)/.test(location.search))return;` +
  `window.__omarchyLab=1;var s=document.createElement('script');s.type='module';s.src='/__lab/panel.js';` +
  `document.head.appendChild(s)})()</script>`

// omarchy.org's own visitor count: this copy's visits aren't its.
const COUNTER = /<script[^>]*src="https:\/\/plausible\.io\/[^>]*><\/script>/g

let pages = 0
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path)
    else if (entry.name.endsWith('.html')) {
      const html = readFileSync(path, 'utf8')
      if (/http-equiv="refresh"/i.test(html) || !html.includes('</head>')) continue
      writeFileSync(path, html.replace(COUNTER, '').replace('</head>', `${LOADER}</head>`))
      pages++
    }
  }
}
walk(process.argv[2])
console.log(`PR panel added to ${pages} pages`)
