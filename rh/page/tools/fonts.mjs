// Writes the page's fonts, STIX Two Text and STIX Two Math (SIL Open Font License 1.1), to fonts/ as WOFF.
// They are read from this Mac's system fonts. Run once, and again only if the system fonts change: node tools/fonts.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { woff } from './woff.mjs';
const FONTS = '/System/Library/Fonts/Supplemental/';
const out = new URL('../fonts/', import.meta.url);
await mkdir(out, { recursive: true });
for (const [file, name] of [['STIXTwoText.ttf', 'stix-two-text'], ['STIXTwoText-Italic.ttf', 'stix-two-text-italic'], ['STIXTwoMath.otf', 'stix-two-math']]) {
  const bytes = woff(await readFile(FONTS + file));
  await writeFile(new URL(`${name}.woff`, out), bytes);
  console.log(`${name}.woff ${(bytes.length / 1024).toFixed(0)} KB`);
}
await writeFile(new URL('OFL.txt', out), 'STIX Two Text and STIX Two Math. Copyright 2001-2021 The STIX Fonts Project Authors (https://github.com/stipub/stixfonts).\nLicensed under the SIL Open Font License, Version 1.1: https://scripts.sil.org/OFL\n');
