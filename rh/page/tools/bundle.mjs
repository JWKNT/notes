// Packs the built pages into one file that needs nothing else: ../../single/index.html.
// Every note becomes a chapter of that file, and the address after the # says which one is shown:
// index.html#27 is note 27, index.html#27/s27-1 is one of its sections.
// The theme's styles, scripts, icons and font are fetched from the live site and put inside the file.
// The text and math fonts, STIX Two (SIL Open Font License), are read from this Mac and put inside too.
// Run after the build: node build.mjs && node tools/bundle.mjs
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { woff } from './woff.mjs';

const page = new URL('../', import.meta.url);
const out = new URL('../../single/', import.meta.url);
const THEME = 'https://jehlp.net/site-theme/v2/';
const FONTS = '/System/Library/Fonts/Supplemental/';

const numbers = (await readdir(new URL('tex/', page)))
  .filter(name => /^\d+\.md$/.test(name)).map(name => parseInt(name)).sort((a, b) => a - b);
// The first note is the page at the top of the site; the others have a folder each.
const FIRST = numbers[0];
const built = new Map();
for (const number of numbers) built.set(number, await readFile(new URL(`${number === FIRST ? '' : `${number}/`}index.html`, page), 'utf8'));

const between = (text, start, end) => {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Missing ${JSON.stringify(start)}`);
  return text.slice(from + start.length, to);
};
const fetched = new Map();
async function theme(path) {
  if (!fetched.has(path)) {
    const response = await fetch(THEME + path, { headers: { 'user-agent': 'site-bundler' } });
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    fetched.set(path, Buffer.from(await response.arrayBuffer()));
  }
  return fetched.get(path);
}
const MIME = { woff2: 'font/woff2', otf: 'font/otf', svg: 'image/svg+xml', png: 'image/png' };
const dataUri = (bytes, extension) => `data:${MIME[extension]};base64,${bytes.toString('base64')}`;

const face = async (family, file, rest) =>
  `@font-face { font-family: "${family}"; src: url(data:font/woff;base64,${woff(await readFile(FONTS + file)).toString('base64')}) format("woff"); ${rest} font-display: swap; }`;

// Styles: the theme's two sheets with their files put inside, then the notes' own sheet.
async function sheet(path) {
  let css = (await theme(path)).toString('utf8');
  // The math font of the theme is a fallback for STIX Two Math, which is inside this file, so it is left out.
  css = css.replace(/@font-face\s*\{[^}]*Latin Modern Math[^}]*\}\s*/g, '');
  const urls = [...new Set([...css.matchAll(/url\("([^")]+)"\)/g)].map(match => match[1]))];
  for (const url of urls) css = css.replaceAll(`url("${url}")`, `url("${dataUri(await theme(url), url.split('.').pop())}")`);
  if (/url\((?!"data:)/.test(css)) throw new Error(`${path}: a file is still outside`);
  return css;
}
const styles = [
  await sheet('base.css'),
  await sheet('components.css'),
  (await readFile(new URL('styles.css', page), 'utf8')).replace(/@font-face\s*\{[^}]*fonts\/stix[^}]*\}\s*/g, ''),
  '/* STIX Two Text and STIX Two Math. Copyright 2001-2021 The STIX Fonts Project Authors (https://github.com/stipub/stixfonts). SIL Open Font License 1.1, https://scripts.sil.org/OFL */',
  await face('STIX Two Text', 'STIXTwoText.ttf', 'font-weight: 400 700; font-style: normal;'),
  await face('STIX Two Text', 'STIXTwoText-Italic.ttf', 'font-weight: 400 700; font-style: italic;'),
  await face('STIX Two Math', 'STIXTwoMath.otf', 'font-weight: 400; font-style: normal;'),
  '.rh-toc-note:not(.is-current) > .rh-toc-sections { display: none; }',
].join('\n');
if (styles.includes('</style')) throw new Error('A style sheet would end the style element');

// Links between notes become links inside the file, and every id gets its note's number in front.
const links = html => html.replace(/href="(\.\.\/|\.\/)?(?:(\d+)\/)?"/g, (whole, up, to) => (up || to ? `href="#${to || FIRST}"` : whole));
function chapter(number) {
  const html = built.get(number);
  let body = between(html, '<main id="notes" class="prose rh-notes" tabindex="-1">\n', '\n      </main>');
  body = body
    .replace(/ id="([^"]+)"/g, ` id="${number}/$1"`)
    .replace(/ aria-(labelledby|describedby|controls)="([^"]+)"/g, ` aria-$1="${number}/$2"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${number}/$1)`)
    .replace(/href="#([^"]+)"/g, (whole, id) => (/^\d+$/.test(id) ? whole : `href="#${number}/${id}"`))
    .replace(/href="(\.\.\/|\.\/)?(?:(\d+)\/)?#([\w-]+)"/g, (whole, up, to, id) =>
      up || to ? `href="#${to || FIRST}/${id}"` : whole);
  body = links(body);
  const title = between(html, '<title>', '</title>').replaceAll('"', '&quot;');
  // The empty anchor is where a link to the chapter lands when scripts are off and all chapters show in a row.
  // With scripts on it is hidden, so the browser does not scroll to it and the chapter opens at the top of the page.
  return `<a class="rh-anchor" id="${number}"></a>\n<div class="rh-chapter" data-note="${number}" data-title="${title}">\n${body}\n</div>`;
}
const sections = number => {
  const list = built.get(number).match(/\n\s*<ul class="rh-toc-sections">[\s\S]*?<\/ul>/);
  return list ? list[0].replace(/href="#([^"]+)"/g, `href="#${number}/$1"`) : '';
};

let html = built.get(FIRST);
const contents = between(html, '<summary>Contents</summary>\n', '\n        </details>');
const allNotes = contents
  .replace(/\n\s*<ul class="rh-toc-sections">[\s\S]*?<\/ul>/, '')
  .replace(/<li class="rh-toc-note(?: is-current)?"><a href="[^"]*"(?: aria-current="page")?>(<span class="rh-toc-number">[0-9A-D]+<\/span>[\s\S]*?)<\/a><\/li>/g,
    (whole, label) => {
      const number = Number(whole.match(/href="(\d+)\//)?.[1] || FIRST);
      return `<li class="rh-toc-note" data-note="${number}"><a href="#${number}">${label}</a>${sections(number)}</li>`;
    })
  // The name of a part leads to the first note of the part.
  .replace(/(<a class="rh-toc-part-name" href=")([^"]*)(")/g, (whole, before, href, after) => `${before}#${(href.match(/(\d+)\/$/) || [0, FIRST])[1]}${after}`);
if ((allNotes.match(/data-note=/g) || []).length !== numbers.length) throw new Error('The list of notes did not convert');

const first = `(function () { var m = /^#(\\d+)/.exec(location.hash); document.getElementById('rh-route').textContent = '.rh-anchor, .rh-chapter:not([data-note="' + (m ? m[1] : ${FIRST}) + '"]) { display: none; }'; })();`;
const router = `(() => {
  // One chapter is shown at a time. The address after the # says which, and the Back button works.
  const route = document.getElementById('rh-route');
  const chapters = new Map([...document.querySelectorAll('.rh-chapter')].map(element => [element.dataset.note, element]));
  const toc = document.querySelector('.rh-toc');
  const details = toc.querySelector('details');
  const compact = () => getComputedStyle(details.querySelector('summary')).display !== 'none';
  let wasCompact = compact();
  new ResizeObserver(() => requestAnimationFrame(() => {
    if (compact() === wasCompact) return;
    wasCompact = compact();
    details.open = !wasCompact;
  })).observe(toc);
  const places = new Map();
  let current = null, clicked = false;
  function show(first) {
    const match = /^#(\\d+)(?:\\/(.+))?$/.exec(location.hash);
    let to = match && chapters.has(match[1]) ? { note: match[1], section: match[2] } : null;
    if (!to) {
      if (current !== null && location.hash && !/^#\\d/.test(location.hash)) return;
      to = { note: '${FIRST}' };
    }
    const changed = to.note !== current;
    if (changed) {
      if (current !== null) places.set(current, scrollY);
      route.textContent = '.rh-anchor, .rh-chapter:not([data-note="' + to.note + '"]) { display: none; }';
      for (const item of toc.querySelectorAll('.rh-toc-note')) {
        const on = item.dataset.note === to.note;
        item.classList.toggle('is-current', on);
        if (on) item.firstElementChild.setAttribute('aria-current', 'page'); else item.firstElementChild.removeAttribute('aria-current');
      }
      document.title = chapters.get(to.note).dataset.title;
      current = to.note;
      if (compact()) details.open = false;
      else {
        const here = toc.querySelector('.is-current');
        if (first) toc.scrollTop = here.offsetTop - toc.clientHeight / 3;
        else if (here.offsetTop < toc.scrollTop || here.offsetTop + here.offsetHeight > toc.scrollTop + toc.clientHeight) toc.scrollTop = here.offsetTop - toc.clientHeight / 3;
      }
    }
    let target = null;
    if (to.section) { try { target = document.getElementById(to.note + '/' + decodeURIComponent(to.section)); } catch {} }
    // A new chapter opens at once at its top, or at the section asked for; inside a chapter the theme scrolls smoothly.
    if (target) target.scrollIntoView({ block: 'start', behavior: changed ? 'instant' : 'auto' });
    else if (changed && !first) scrollTo({ top: clicked ? 0 : places.get(to.note) || 0, behavior: 'instant' });
    clicked = false;
    return target;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.hash === location.hash) { if (/^#\\d+$/.test(link.hash)) scrollTo(0, 0); return; }
    clicked = true;
    setTimeout(() => { clicked = false; }, 400);
  }, true);
  addEventListener('hashchange', () => show(false));
  // The fonts inside the file take a moment to be read, and the text moves when they arrive. A section
  // asked for in the address is found again then, unless the reader has started to move the page.
  const asked = show(true);
  if (asked) {
    let moved = false;
    for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) addEventListener(type, () => { moved = true; }, { once: true, passive: true });
    const again = () => { if (!moved) asked.scrollIntoView({ block: 'start', behavior: 'instant' }); };
    document.fonts.ready.then(again);
    addEventListener('load', again, { once: true });
  }
})();`;

const replaceOnce = (text, pattern, value) => {
  if (!pattern.test(text)) throw new Error(`Missing ${pattern}`);
  return text.replace(pattern, () => value);
};
html = replaceOnce(html, /<link rel="icon" href="[^"]*" type="image\/png">/, `<link rel="icon" href="${dataUri(await readFile(new URL('assets/favicon.png', page)), 'png')}" type="image/png">`);
// The file has no address of its own, so the tags that give one are taken out.
html = html.replace(/\s*<link rel="canonical"[^>]*>/, '').replace(/\s*<meta property="og:(?:url|image)[^"]*"[^>]*>/g, '');
html = replaceOnce(html, /<script src="[^"]*theme\.js[^"]*"><\/script>/, `<script>${(await theme('theme.js')).toString('utf8')}</script>`);
html = replaceOnce(html, /\s*<link rel="stylesheet" href="[^"]*base\.css[^"]*">\s*<link rel="stylesheet" href="[^"]*components\.css[^"]*">\s*<link rel="stylesheet" href="[^"]*styles\.css[^"]*">/,
  `\n    <style>\n${styles}\n    </style>\n    <style id="rh-route"></style>\n    <script>${first}</script>`);
html = replaceOnce(html, /\s*<script src="[^"]*components\.js[^"]*" defer><\/script>/, '');
html = replaceOnce(html, /<h1 class="site-title"><a href="[^"]*">/, `<h1 class="site-title"><a href="#${FIRST}">`);
html = replaceOnce(html, /<summary>Contents<\/summary>\n[\s\S]*?\n        <\/details>\s*<script>[\s\S]*?<\/script>/, `<summary>Contents</summary>\n${allNotes}\n        </details>`);
html = replaceOnce(html, /(<main id="notes" class="prose rh-notes" tabindex="-1">)\n[\s\S]*?\n(      <\/main>)/, `<main id="notes" class="prose rh-notes" tabindex="-1">\n${numbers.map(chapter).join('\n')}\n      </main>`);
html = replaceOnce(html, /\n  <\/body>/, `\n    <script>${router}</script>\n    <script>${(await theme('components.js')).toString('utf8')}</script>\n  </body>`);

// Links to other sites may stay. Anything else that points outside the file is a mistake.
const outside = [...html.matchAll(/(?:src|href)="(?!#|data:)([^"]*)"/g)].map(match => match[1]).filter(url => !/^https?:\/\//.test(url));
if (/<(?:script|img|link)[^>]*(?:src|href)="https?:/.test(html)) throw new Error('A script, image or style sheet is still loaded from the network');
if (outside.length) throw new Error(`Still points outside the file: ${[...new Set(outside)].slice(0, 5).join(', ')}`);

await mkdir(out, { recursive: true });
await writeFile(new URL('index.html', out), html);
console.log(`single/index.html: ${numbers.length} notes, ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MB`);
