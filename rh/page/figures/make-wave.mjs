// Draws two figures about one wave.
//   wave.svg     the wave of the first pair of zeroes, sqrt(x) cos(14.1347 log x), for x up to 100,
//                between the curves sqrt(x) and -sqrt(x).
//   ceiling.svg  a wave of size x^0.8 against a ceiling that grows like x^0.6: the crests end up above it.
//                The exponents and the height of the ceiling are chosen for the picture only.
// Run: node figures/make-wave.mjs
import { writeFile } from 'node:fs/promises';

const f = v => v.toFixed(1);
const GAMMA = 14.134725; // height of the first zero of zeta

// wave.svg
{
  const XMAX = 100;
  const X = x => 56 + x * 5.4;
  const Y = y => 150 - y * 12;
  let curve = '';
  for (let u = 0; u <= Math.log(XMAX) + 1e-9; u += Math.log(XMAX) / 900) {
    const x = Math.exp(u);
    curve += `${curve ? 'L' : 'M'}${f(X(x))} ${f(Y(Math.sqrt(x) * Math.cos(GAMMA * u)))}`;
  }
  let top = ''; let bottom = '';
  for (let x = 0; x <= XMAX + 1e-9; x += 0.5) {
    top += `${top ? 'L' : 'M'}${f(X(x))} ${f(Y(Math.sqrt(x)))}`;
    bottom += `${bottom ? 'L' : 'M'}${f(X(x))} ${f(Y(-Math.sqrt(x)))}`;
  }
  const ticks = [20, 40, 60, 80, 100];
  // Crests: the points where the cosine is 1, x = exp(2 pi n / gamma).
  const crests = [7, 8, 9, 10].map(n => Math.exp((2 * Math.PI * n) / GAMMA));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" role="img" aria-label="A wave drawn for x from 1 to 100. It swings between the curves square root of x and minus square root of x. Its swings get wider as x grows: the last four crests are near 22, 35, 55 and 85.">
  <g class="fig-faint" stroke-width="1">${ticks.map(t => `<line x1="${f(X(t))}" y1="${f(Y(-10))}" x2="${f(X(t))}" y2="${f(Y(10))}"/>`).join('')}</g>
  <g class="fig-line" stroke-width="1"><line x1="${f(X(0))}" y1="${f(Y(0))}" x2="${f(X(XMAX))}" y2="${f(Y(0))}"/><line x1="${f(X(0))}" y1="${f(Y(-10))}" x2="${f(X(0))}" y2="${f(Y(10))}"/></g>
  <g class="fig-line" fill="none" stroke-width="1.2" stroke-dasharray="5 4"><path d="${top}"/><path d="${bottom}"/></g>
  <path class="fig-accent" d="${curve}" fill="none" stroke-width="1.6" stroke-linejoin="round"/>
  <g font-size="15" text-anchor="middle">${ticks.map(t => `<text x="${f(X(t))}" y="${f(Y(-10) + 20)}">${t}</text>`).join('')}</g>
  <g font-size="15" text-anchor="end"><text x="${f(X(0) - 8)}" y="${f(Y(10) + 5)}">10</text><text x="${f(X(0) - 8)}" y="${f(Y(0) + 5)}">0</text><text x="${f(X(0) - 8)}" y="${f(Y(-10) + 5)}">−10</text></g>
  <g class="fig-accent-text" font-size="15" text-anchor="middle">${crests.map(c => `<text x="${f(X(c))}" y="${f(Y(Math.sqrt(c)) - 9)}">${c.toFixed(1)}</text>`).join('')}</g>
  <g class="fig-muted" font-size="16" text-anchor="end"><text x="${f(X(XMAX) - 6)}" y="${f(Y(10) - 10)}">√<tspan class="fig-math">x</tspan></text><text x="${f(X(XMAX) - 6)}" y="${f(Y(-10) - 16)}">−√<tspan class="fig-math">x</tspan></text></g>
</svg>
`;
  await writeFile(new URL('wave.svg', import.meta.url), svg);
  console.log('wave.svg: crests at', crests.map(c => c.toFixed(2)).join(', '), ' ratio', Math.exp((2 * Math.PI) / GAMMA).toFixed(4));
}

// ceiling.svg
{
  const XMAX = 1000; const BETA = 0.8; const CAP = 0.6; const C = 3.02; const PHASE = 0.28;
  const X = x => 46 + x * 0.566;
  const Y = y => 150 - y * 0.5;
  const wave = x => x ** BETA * Math.cos(GAMMA * Math.log(x) - PHASE);
  const cap = x => C * x ** CAP;
  let curve = ''; let ceiling = ''; const above = []; let run = null;
  for (let u = Math.log(4); u <= Math.log(XMAX) + 1e-9; u += Math.log(XMAX) / 1400) {
    const x = Math.exp(u); const w = wave(x);
    curve += `${curve ? 'L' : 'M'}${f(X(x))} ${f(Y(w))}`;
    if (w > cap(x)) { (run ??= []).push(x); } else if (run) { above.push(run); run = null; }
  }
  if (run) above.push(run);
  for (let x = 0; x <= XMAX + 1e-9; x += 2) ceiling += `${ceiling ? 'L' : 'M'}${f(X(x))} ${f(Y(cap(x)))}`;
  // The parts of the wave above the ceiling, filled.
  const patches = above.map(xs => `M${xs.map(x => `${f(X(x))} ${f(Y(wave(x)))}`).join('L')}L${[...xs].reverse().map(x => `${f(X(x))} ${f(Y(cap(x)))}`).join('L')}Z`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" role="img" aria-label="A wave that swings above and below zero with growing size, and a ceiling curve that rises more slowly. The first crests stay under the ceiling. The later crests rise above it, each by more than the one before.">
  <line class="fig-line" x1="${f(X(0))}" y1="${f(Y(0))}" x2="${f(X(XMAX))}" y2="${f(Y(0))}" stroke-width="1"/>
  <line class="fig-line" x1="${f(X(0))}" y1="${f(Y(-260))}" x2="${f(X(0))}" y2="${f(Y(260))}" stroke-width="1"/>
  <path class="fig-fill-accent" d="${patches}" stroke="none"/>
  <path class="fig-accent" d="${curve}" fill="none" stroke-width="1.6" stroke-linejoin="round"/>
  <path class="fig-ink" d="${ceiling}" fill="none" stroke-width="1.5"/>
  <text x="${f(X(XMAX))}" y="${f(Y(0) + 22)}" font-size="16" text-anchor="end" class="fig-math">x</text>
  <text x="${f(X(0) - 8)}" y="${f(Y(0) + 5)}" font-size="15" text-anchor="end">0</text>
  <text x="${f(X(40))}" y="${f(Y(150))}" font-size="16">the ceiling <tspan class="fig-math">x</tspan><tspan font-size="12" dy="-7">1/2 + ε</tspan></text>
  <text class="fig-accent-text" x="${f(X(40))}" y="${f(Y(-190))}" font-size="16">a wave of size <tspan class="fig-math">x</tspan><tspan class="fig-math" font-size="12" dy="-7">β</tspan><tspan dy="7"> with </tspan><tspan class="fig-math">β</tspan> bigger than ½</text>
  <text class="fig-muted" x="${f(X(640))}" y="${f(Y(236))}" font-size="15" text-anchor="middle">through the ceiling</text>
</svg>
`;
  await writeFile(new URL('ceiling.svg', import.meta.url), svg);
  console.log('ceiling.svg: runs above the ceiling', above.map(xs => `${xs[0].toFixed(0)}-${xs.at(-1).toFixed(0)}`).join(', '));
}
