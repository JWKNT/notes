import { createRequire } from 'node:module';
import { homedir } from 'node:os';
// playwright-core is taken from an npx cache; set PLAYWRIGHT_NODE_MODULES to use another copy.
const { chromium } = createRequire(process.env.PLAYWRIGHT_NODE_MODULES || `${homedir()}/.npm/_npx/e41f203b7505f1fb/node_modules/`)('playwright-core');
import { readdirSync } from 'node:fs';
const base = 'http://localhost:4180/';
const numbers = readdirSync(new URL('../tex/', import.meta.url)).filter(f => /^\d+\.md$/.test(f)).map(f => parseInt(f)).sort((a, b) => a - b);
const widths = [[1800, 1000], [1600, 900], [1440, 900], [1100, 800], [390, 800]];
const browser = await chromium.launch();
const problems = [];
for (const scheme of ['light', 'dark']) {
  for (const [w, h] of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    for (const n of numbers) {
      errors.length = 0;
      await page.goto(base + (n === numbers[0] ? '' : n + '/'), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const r = await page.evaluate(() => {
        const out = { docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, eq: [], notes: [], fig: [] };
        for (const e of document.querySelectorAll('.ui-equation')) {
          const over = e.scrollWidth - e.clientWidth;
          if (over > 1) out.eq.push({ over, text: e.textContent.trim().slice(0, 50) });
        }
        const notes = [...document.querySelectorAll('.rh-note')].map(e => ({ r: e.getBoundingClientRect(), t: e.textContent.trim().slice(0, 40), float: getComputedStyle(e).float }));
        for (let i = 1; i < notes.length; i++) {
          const a = notes[i - 1], b = notes[i];
          if (a.float === 'right' && b.float === 'right' && b.r.top < a.r.bottom - 1) out.notes.push({ a: a.t, b: b.t, overlap: Math.round(a.r.bottom - b.r.top) });
        }
        const vw = document.documentElement.clientWidth;
        for (const n of notes) if (n.r.right > vw + 1 || n.r.left < -1) out.notes.push({ offscreen: n.t, left: Math.round(n.r.left), right: Math.round(n.r.right) });
        // notes pushed far below the block they annotate
        for (const e of document.querySelectorAll('.rh-note')) {
          const next = e.nextElementSibling; if (!next) continue;
          const d = e.getBoundingClientRect().top - next.getBoundingClientRect().top;
          if (getComputedStyle(e).float === 'right' && Math.abs(d) > 40) out.notes.push({ drift: Math.round(d), t: e.textContent.trim().slice(0, 40) });
        }
        for (const b of document.querySelectorAll('.rh-box, .rh-questions')) { const over = b.scrollWidth - b.clientWidth; const br = b.getBoundingClientRect(), mr = b.parentElement.getBoundingClientRect(); if (over > 1 || br.right > mr.right + 1) out.notes.push({ box: b.textContent.trim().slice(0, 30), over, right: Math.round(br.right - mr.right) }); }
        const tocEl = document.querySelector('.rh-toc'), cur = tocEl && tocEl.querySelector('.is-current'); if (cur && getComputedStyle(tocEl).position === 'sticky') { const cr = cur.getBoundingClientRect(), tr = tocEl.getBoundingClientRect(); if (cr.top < tr.top - 1 || cr.top > tr.bottom - 20) out.notes.push({ tocHidden: Math.round(cr.top), tocBottom: Math.round(tr.bottom) }); }
        const main = document.querySelector('.rh-notes');
        out.fontFamily = getComputedStyle(main).fontFamily.slice(0, 40);
        out.h = document.documentElement.scrollHeight;
        return out;
      });
      if (r.docOverflow > 1 || r.eq.length || r.notes.length || errors.length) problems.push({ scheme, w, n, docOverflow: r.docOverflow, eq: r.eq, notes: r.notes, errors: errors.slice(0, 3) });
    }
    await ctx.close();
  }
}
for (const p of problems) console.log(p.scheme, p.w, "note", p.n, "doc", p.docOverflow, p.eq.map(e => e.over + ":" + e.text.slice(0, 28)).join(" | "), JSON.stringify(p.notes), p.errors.join(";"));
console.log('dark-only problems:', problems.filter(p => p.scheme === 'dark').length, 'light:', problems.filter(p => p.scheme === 'light').length);
await browser.close();
