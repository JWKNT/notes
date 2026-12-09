// Builds one page per note in tex/: the first note is index.html, note N is N/index.html. Every page
// lists all notes on the left, and the sections of the note it shows.
//
// tex/parts.md says what each group of notes covers: a line "# Name of the group", then a paragraph.
// The paragraph is shown above the first note of the group.
//
// A note is Markdown with a short header:
//   title: The name of the note        (first lines of the file)
//   part: The name of a group          (optional; starts a new group in the list of notes)
// Then:
//   text before the first "# "         the opening paragraph of the note
//   # Heading                          starts a section
//   a blank line                       ends a paragraph
//   1) item, 1. item, - item           a list
//   > text                             a note in the margin, beside the block that follows it. A note that
//                                      starts "From [[N]]" is a reminder; one that starts with **a term** explains
//                                      the term; any other is an aside. The three look different.
//   >![caption](name)                  a small drawing in the margin
//   ::: kind Title                     opens a box, and a line with only ::: closes it. The kinds are definition,
//                                      theorem, idea, example, analogy, careful and recap; the title is optional.
//   ::: questions                      at the very end of the note: questions the note answers. Each starts with
//   Q: a question                      "Q:" and its answer with "A:", and a line with only ::: closes the list.
//   A: its answer                      They are shown in a box at the foot of the page.
//   !! $$...$$                         a display formula marked as one the story rests on
//   ![caption](name)                   the drawing figures/name.svg, with its caption
//   [[7]] or [[7|these words]]         a link to note 7
// Math is TeX: $...$ inline, $$...$$ on its own line for a display.
// Temml typesets the math to MathML here, so the page loads no typesetter.
// Run: node build.mjs
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const here = new URL('./', import.meta.url);
// Temml comes from this folder after npm install, or from a checkout of ai-math beside the notes.
const { default: temml } = await import('temml').catch(() => import(new URL('../../../ai-math/node_modules/temml/dist/temml.mjs', here)));

const THEME = 'https://jehlp.net/site-theme/v2/';
const TITLE = 'Riemann Hypothesis';
const VERSION = Date.now().toString(36);
const DESCRIPTION = 'Notes on the Riemann hypothesis and its proof: a motivated story, told one idea at a time, from the zeta function to the seesaw identity.';
// Where the pages are published. Link previews need absolute addresses.
const SITE = 'https://jehlp.net/notes/rh/';
const CARD = `${THEME}cards/notes.png`;

const files = (await readdir(new URL('tex/', here)))
  .filter(name => /^\d+\.md$/.test(name))
  .sort((a, b) => parseInt(a) - parseInt(b));

const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const slug = heading => heading.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DISPLAY = /^(!!\s*)?\u0000(\d+)\u0000$/;
const BOXES = { definition: 'Definition', theorem: 'Theorem', idea: 'Idea', example: 'Example', analogy: 'Analogy', careful: 'Careful', recap: 'The story so far' };
const FIRST = parseInt(files[0]);
const hrefTo = (from, to) => `${from === FIRST ? '' : '../'}${to === FIRST ? '' : `${to}/`}` || './';

// The header of a note: its title and, on the first note of a group, the group's name.
function header(source) {
  const meta = {};
  const lines = source.split('\n');
  while (lines.length && /^(title|part):\s*\S/.test(lines[0])) {
    const [, key, value] = lines.shift().match(/^(title|part):\s*(.+)$/);
    meta[key] = value.trim();
  }
  return { meta, body: lines.join('\n') };
}

const sources = await Promise.all(files.map(async name => {
  const number = parseInt(name);
  const { meta, body } = header(await readFile(new URL(`tex/${name}`, here), 'utf8'));
  return { name, number, title: meta.title || `Note ${number}`, part: meta.part || null, body };
}));
const titles = new Map(sources.map(source => [source.number, source.title]));

const figures = new Map();
async function figure(name) {
  if (!figures.has(name)) figures.set(name, (await readFile(new URL(`figures/${name}.svg`, here), 'utf8')).trim());
  return figures.get(name);
}

// One note becomes one page: its sections, each with a heading id.
async function parse(source, number) {
  // Math first, so that Markdown and quote rules never touch TeX.
  const math = [];
  const stash = (tex, display) => `\u0000${math.push(display
    ? temml.renderToString(tex.trim(), { displayMode: true, throwOnError: true, annotate: false })
    : temml.renderToString(tex.trim(), { displayMode: false, throwOnError: true, annotate: false })) - 1}\u0000`;
  const text = source
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => stash(tex, true))
    .replace(/\$([^$\n]+?)\$/g, (_, tex) => stash(tex, false));
  const restore = html => html.replace(/\u0000(\d+)\u0000/g, (_, i) => math[i]);
  const link = (_, target, words) => {
    const to = parseInt(target);
    if (!titles.has(to)) throw new Error(`Note ${number} links to note ${to}, which does not exist`);
    return `<a href="${hrefTo(number, to)}">${words || escapeHtml(titles.get(to))}</a>`;
  };
  const inline = raw => restore(escapeHtml(raw)
    .replace(/(^|[\s(\[{—-])"/g, '$1“').replace(/"/g, '”')
    .replace(/(^|[\s(\[{—-])'/g, '$1‘').replace(/'/g, '’')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(\S(?:[^*]*\S)?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(\S(?:[^*]*\S)?)\*/g, '<em>$1</em>')
    .replace(/\[\[(\d+)(?:\|([^\]]+))?\]\]/g, link)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>'))
    // Hold a formula and the punctuation or suffix after it ("th", "s") on one line.
    .replace(/(<math>(?:(?!<\/math>)[\s\S])*<\/math>)([,.:;)?!]+|(?:th|st|nd|rd|s)\b[,.:;)]*)/g, '<span class="rh-nobreak">$1$2</span>');
  const equation = (i, key) => `<div class="ui-equation${key ? ' rh-key' : ''}" data-scroll-region data-scroll-noun="of the formula" aria-label="Formula">${math[i]}</div>`;

  // Blocks: paragraphs, lists, displays, margin notes and drawings, grouped into sections.
  const sections = [{ heading: null, blocks: [] }];
  let paragraph = [];
  let list = null;
  let note = [];
  let tag = 'ol';
  let box = null;
  let questions = null;
  const current = () => (box ? box.blocks : sections.at(-1).blocks);
  const endParagraph = () => { if (paragraph.length) current().push(`<p>${inline(paragraph.join(' '))}</p>`); paragraph = []; };
  const endList = () => { if (list) current().push(`<${tag} class="rh-list">\n${list.map(item => `  <li>${inline(item)}</li>`).join('\n')}\n</${tag}>`); list = null; };
  // A note in the margin is a reminder of an earlier note, the meaning of a term, or an aside.
  const endNote = () => {
    if (!note.length) return;
    const words = note.join(' ');
    const kind = /^From \[\[/.test(words) ? 'recall' : /^\*\*/.test(words) ? 'term' : 'aside';
    current().push(`<aside class="rh-note rh-note--${kind}"><p>${inline(words)}</p></aside>`);
    note = [];
  };
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    const heading = trimmed.match(/^#{1,6}\s+(.+)$/);
    const item = trimmed.match(/^(\d+[.)]|[-*])\s+(.+)$/);
    const marginDrawing = trimmed.match(/^>!\[([^\]]*)\]\(([\w-]+)\)$/);
    const margin = trimmed.match(/^>\s?(.*)$/);
    const drawing = trimmed.match(/^!\[([^\]]*)\]\(([\w-]+)\)$/);
    const display = trimmed.match(DISPLAY);
    const open = trimmed.match(/^:::\s*([a-z]+)(?:\s+(.+))?$/);
    // The questions at the end of a note: "Q:" starts a question, "A:" its answer, and other lines carry on.
    if (box?.kind === 'questions' && trimmed !== ':::') {
      const part = trimmed.match(/^([QA]):\s*(.+)$/);
      if (part?.[1] === 'Q') box.blocks.pairs.push({ question: part[2], answer: '' });
      else if (!box.blocks.pairs.length) { if (trimmed) throw new Error(`Note ${number}: the questions must start with "Q:"`); }
      else if (part) box.blocks.pairs.at(-1).answer = part[2];
      else if (trimmed) { const pair = box.blocks.pairs.at(-1); if (pair.answer) pair.answer += ` ${trimmed}`; else pair.question += ` ${trimmed}`; }
      continue;
    }
    if (questions && trimmed) throw new Error(`Note ${number}: the questions must come last`);
    if (!trimmed) { endParagraph(); endNote(); } // a list runs on across blank lines until a non-item line
    else if (trimmed === ':::') {
      if (!box) throw new Error(`Note ${number}: a box is closed that was not opened`);
      endParagraph(); endList();
      if (note.length) throw new Error(`Note ${number}: a margin note at the end of a box`);
      const { kind, title, blocks } = box;
      box = null;
      if (kind === 'questions') {
        if (!blocks.pairs.length || blocks.pairs.some(pair => !pair.answer)) throw new Error(`Note ${number}: a question has no answer`);
        questions = `<aside class="rh-questions" aria-label="Questions and answers">\n<dl>\n${blocks.pairs.map(pair => `<dt>${inline(pair.question)}</dt>\n<dd>${inline(pair.answer)}</dd>`).join('\n')}\n</dl>\n</aside>`;
        continue;
      }
      current().push(`<div class="rh-box rh-box--${kind}" role="note">\n<p class="rh-box-head"><span class="rh-box-kind">${BOXES[kind]}</span>${title ? ` <span class="rh-box-title">${inline(title)}</span>` : ''}</p>\n${blocks.join('\n')}\n</div>`);
    }
    else if (open) {
      if (box) throw new Error(`Note ${number}: a box inside a box`);
      if (open[1] !== 'questions' && !BOXES[open[1]]) throw new Error(`Note ${number}: no box of the kind "${open[1]}"`);
      endParagraph(); endList(); endNote();
      box = open[1] === 'questions' ? { kind: 'questions', blocks: { pairs: [] } } : { kind: open[1], title: open[2]?.trim(), blocks: [] };
    }
    else if (box && (heading || margin)) throw new Error(`Note ${number}: a heading or margin note inside a box`);
    else if (marginDrawing) {
      endParagraph(); endList(); endNote();
      const caption = marginDrawing[1].trim();
      current().push(`<aside class="rh-note rh-note--figure"><figure class="rh-figure">\n${await figure(marginDrawing[2])}${caption ? `\n<figcaption>${inline(caption)}</figcaption>` : ''}\n</figure></aside>`);
    }
    else if (heading) { endParagraph(); endList(); endNote(); sections.push({ heading: heading[1].trim(), blocks: [] }); }
    else if (display) { endParagraph(); endList(); endNote(); current().push(equation(display[2], Boolean(display[1]))); }
    else if (margin) { endParagraph(); endList(); note.push(margin[1]); }
    else if (drawing) {
      endParagraph(); endList(); endNote();
      const caption = drawing[1].trim();
      current().push(`<figure class="rh-figure">\n${await figure(drawing[2])}${caption ? `\n<figcaption>${inline(caption)}</figcaption>` : ''}\n</figure>`);
    }
    else if (item) {
      endParagraph(); endNote();
      const kind = /^[-*]$/.test(item[1]) ? 'ul' : 'ol';
      if (list && kind !== tag) endList();
      tag = kind;
      (list ??= []).push(item[2]);
    }
    else if (list && /^\s/.test(line)) list[list.length - 1] += ` ${trimmed}`;
    else { endList(); endNote(); paragraph.push(trimmed); }
  }
  endParagraph(); endList(); endNote();
  if (box) throw new Error(`Note ${number}: the box "${box.kind}" is not closed`);

  const used = new Set();
  const kept = sections.filter(section => section.heading || section.blocks.length);
  for (const section of kept) {
    if (!section.heading) continue;
    let id = slug(section.heading) || 'section';
    while (used.has(id)) id += '-2';
    used.add(id);
    section.id = id;
    section.title = inline(section.heading);
  }
  const body = kept.map(section => {
    const blocks = section.blocks.join('\n');
    return section.id
      ? `<section class="rh-section" aria-labelledby="${section.id}">\n<h3 id="${section.id}">${section.title}</h3>\n${blocks}\n</section>`
      : `<section class="rh-section rh-lead">\n${blocks}\n</section>`;
  }).join('\n\n');
  return { body, questions, headings: kept.filter(section => section.id), formulas: math.length, lead: kept[0] && !kept[0].id ? kept[0].blocks.join('\n') : '' };
}

// What each group of notes covers, from tex/parts.md.
const about = new Map();
{
  const text = await readFile(new URL('tex/parts.md', here), 'utf8').catch(() => '');
  for (const chunk of text.split(/^# /m).slice(1)) {
    const end = chunk.indexOf('\n');
    about.set(chunk.slice(0, end).trim(), chunk.slice(end + 1).trim());
  }
}
const ORDINALS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const partNames = sources.filter(source => source.part).map(source => source.part);
for (const name of about.keys()) if (!partNames.includes(name)) throw new Error(`parts.md describes "${name}", which no note starts`);
const missing = partNames.filter(name => !about.get(name));
if (missing.length) console.warn(`No summary in tex/parts.md for: ${missing.join(', ')}`);

// The first note is the index page; note N is N/index.html.
const pages = [];
for (const source of sources) {
  const page = { ...source, path: source.number === FIRST ? '' : `${source.number}/`, ...await parse(source.body, source.number) };
  // The first note of a group opens with the group's name and what the group covers.
  if (source.part && about.get(source.part)) {
    const label = `Part ${ORDINALS[partNames.indexOf(source.part)]}`;
    const summary = (await parse(about.get(source.part), source.number)).lead;
    page.opener = `<aside class="rh-part" id="part" aria-label="${label}: ${escapeHtml(source.part)}">\n<p class="rh-part-head"><span class="rh-part-number">${label}</span> <span class="rh-part-name">${escapeHtml(source.part)}</span></p>\n${summary}\n</aside>`;
  }
  pages.push(page);
}

// The Mathematics symbol from the homepage, drawn black. The theme inverts it in dark mode.
const MARK = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-18 32 32)" fill="none" stroke="#000"><path d="M32 32C22 13 5 15 5 32S22 51 32 32 59 13 59 32 42 51 32 32Z" stroke-width="2.3" transform="translate(1 5)" opacity=".45"/><path d="M32 32C22 13 5 15 5 32S22 51 32 32 59 13 59 32 42 51 32 32Z" stroke-width="3.6"/></g></svg>')}`;

function render(page, index) {
  const root = page.path ? '../' : '';
  // The list of notes: groups, then notes; only the note in view shows its sections.
  const groups = [];
  for (const other of pages) {
    if (other.part || !groups.length) groups.push({ name: other.part, notes: [] });
    groups.at(-1).notes.push(other);
  }
  const toc = groups.map(group => {
    const notes = group.notes.map(other => {
      const current = other === page;
      const sections = current && other.headings.length
        ? `\n            <ul class="rh-toc-sections">\n${other.headings.map(h => `              <li><a href="#${h.id}">${h.title}</a></li>`).join('\n')}\n            </ul>`
        : '';
      return `          <li class="rh-toc-note${current ? ' is-current' : ''}"><a href="${hrefTo(page.number, other.number)}"${current ? ' aria-current="page"' : ''}><span class="rh-toc-number">${other.number}</span><span>${escapeHtml(other.title)}</span></a>${sections}</li>`;
    }).join('\n');
    return `        <li class="rh-toc-part">${group.name ? `\n          <a class="rh-toc-part-name" href="${hrefTo(page.number, group.notes[0].number)}">${escapeHtml(group.name)}</a>` : ''}\n          <ol>\n${notes}\n          </ol>\n        </li>`;
  }).join('\n');
  const previous = pages[index - 1];
  const next = pages[index + 1];
  const pager = `<nav class="rh-pager" aria-label="Notes before and after">${previous ? `<a class="rh-pager-previous" rel="prev" href="${hrefTo(page.number, previous.number)}"><span aria-hidden="true">←</span> ${escapeHtml(previous.title)}</a>` : '<span></span>'}${next ? `<a class="rh-pager-next" rel="next" href="${hrefTo(page.number, next.number)}">${escapeHtml(next.title)} <span aria-hidden="true">→</span></a>` : ''}</nav>`;
  const pageTitle = page.number === FIRST ? TITLE : `${page.title} · ${TITLE}`;
  const part = pages.slice(0, index + 1).reverse().find(other => other.part)?.part;
  const description = page.number === FIRST || !part ? DESCRIPTION : `Chapter ${page.number} of ${pages.length} of the notes on the Riemann hypothesis and its proof, in the part ${part}.`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${SITE}${page.path}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="jehlp.net">
    <meta property="og:title" content="${escapeHtml(pageTitle)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${SITE}${page.path}">
    <meta property="og:image" content="${CARD}">
    <meta property="og:image:width" content="600">
    <meta property="og:image:height" content="600">
    <meta property="og:image:alt" content="The Notes symbol">
    <meta name="twitter:card" content="summary">
    <meta name="theme-color" content="#fbfaf7">
    <title>${escapeHtml(pageTitle)} · jehlp.net</title>
    <link rel="icon" href="${root}assets/favicon.png" type="image/png">
    <script src="${THEME}theme.js?v=20261009-reading-folio"></script>
    <link rel="stylesheet" href="${THEME}base.css?v=20261108-justify">
    <link rel="stylesheet" href="${THEME}components.css?v=20261108-margin">
    <link rel="stylesheet" href="${root}styles.css?v=${VERSION}">
    <script src="${THEME}components.js?v=20261108-margin" defer></script>
  </head>
  <body data-site-tone="blue">
    <a class="skip-link" href="#notes">Skip to the notes</a>
    <header class="site-header site-header--identity">
      <div class="site-brand"><img class="site-mark" src="${MARK}" width="32" height="32" alt=""><h1 class="site-title"><a href="${root || './'}">${TITLE}</a></h1></div>
      <nav aria-label="Site links"><span class="site-utility-pair"><a class="site-home" href="https://jehlp.net/" aria-label="Home — jehlp.net" title="Home — jehlp.net"><span aria-hidden="true">✳</span></a><button class="theme-toggle" type="button" data-theme-toggle aria-label="Use dark theme" aria-pressed="false">◐</button></span></nav>
    </header>
    <div class="rh-shell">
      <nav class="rh-toc" aria-label="Contents">
        <details open>
          <summary>Contents</summary>
          <ol>
${toc}
          </ol>
        </details>
        <script>if (matchMedia('(max-width: 61.99rem)').matches) document.currentScript.previousElementSibling.open = false; else { const toc = document.currentScript.parentElement, here = toc.querySelector('.is-current'); if (here && toc.scrollHeight > toc.clientHeight) toc.scrollTop = here.offsetTop - toc.clientHeight / 3; }</script>
      </nav>
      <main id="notes" class="prose rh-notes" tabindex="-1">
${page.opener ? `${page.opener}\n` : ''}<h2 class="rh-title"><span class="rh-title-number">${page.number}</span> ${escapeHtml(page.title)}</h2>
${page.body}${page.questions ? `\n${page.questions}` : ''}
${pager}
      </main>
    </div>
  </body>
</html>
`;
}

for (const [index, page] of pages.entries()) {
  if (page.path) await mkdir(new URL(page.path, here), { recursive: true });
  await writeFile(new URL(`${page.path}index.html`, here), render(page, index));
}
console.log(pages.map(page => `${(page.path || './').padEnd(4)} ${page.title}: ${page.headings.length} sections, ${page.formulas} formulas`).join('\n'));
