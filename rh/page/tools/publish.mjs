// Copies the built pages from page/ to the folder above it, which is what jehlp.net/notes/rh/ serves.
// Run after the build: node build.mjs && node tools/publish.mjs
import { cp, readdir, rm } from 'node:fs/promises';
const page = new URL('../', import.meta.url);
const out = new URL('../../', import.meta.url);
// Read the source list so a stale build directory can never revive a removed note.
const sources = (await readdir(new URL('tex/', page))).filter(name => /^\d+\.md$/.test(name))
  .map(name => parseInt(name)).sort((a, b) => a - b);
if (sources[0] !== 1) throw new Error('Missing first note');
const built = sources.slice(1).map(String);
// Pages of notes that no longer exist are removed.
for (const entry of await readdir(out, { withFileTypes: true })) if (entry.isDirectory() && /^\d+$/.test(entry.name) && !built.includes(entry.name)) await rm(new URL(`${entry.name}/`, out), { recursive: true });
for (const name of ['index.html', 'styles.css', 'fonts', 'assets', ...built]) await cp(new URL(name, page), new URL(name, out), { recursive: true });
console.log(`published ${built.length + 1} pages to ${out.pathname}`);
