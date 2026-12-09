// Draws figures/explicit.svg: the prime-power count psi(x) as a staircase, its trend x, and
// the trend minus the waves of the first zeroes of zeta. The zeroes are computed here, as
// sign changes of Hardy's Z function, so the drawing rests on no typed-in table.
// Run: node figures/make-explicit.mjs
import { writeFile } from 'node:fs/promises';

// eta(s) by Borwein's algorithm; zeta(s) = eta(s) / (1 - 2^(1-s)). Complex numbers are [re, im].
const N = 170;
const d = (() => {
  const out = []; let sum = 0; let term = 1 / N; // term_i = (N+i-1)! 4^i / ((N-i)! (2i)!)
  for (let i = 0; i <= N; i += 1) {
    if (i > 0) term *= (4 * (N + i - 1) * (N - i + 1)) / ((2 * i) * (2 * i - 1));
    sum += term; out.push(N * sum);
  }
  return out;
})();
function zeta(re, im) {
  let sr = 0; let si = 0;
  for (let k = 0; k < N; k += 1) {
    const w = ((k % 2 ? -1 : 1) * (d[k] - d[N])) / d[N];
    const mag = Math.exp(-re * Math.log(k + 1)); const ang = -im * Math.log(k + 1);
    sr += w * mag * Math.cos(ang); si += w * mag * Math.sin(ang);
  }
  const er = -sr; const ei = -si; // eta
  const m = Math.exp((1 - re) * Math.LN2); const a = -im * Math.LN2;
  const qr = 1 - m * Math.cos(a); const qi = -m * Math.sin(a);
  const q = qr * qr + qi * qi;
  return [(er * qr + ei * qi) / q, (ei * qr - er * qi) / q];
}
const theta = t => (t / 2) * Math.log(t / (2 * Math.PI)) - t / 2 - Math.PI / 8 + 1 / (48 * t) + 7 / (5760 * t ** 3);
const Z = t => { const [zr, zi] = zeta(0.5, t); return Math.cos(theta(t)) * zr - Math.sin(theta(t)) * zi; };

const zeroes = [];
for (let t = 10; t < 103 && zeroes.length < 30; t += 0.05) {
  if (Z(t) * Z(t + 0.05) < 0) {
    let lo = t; let hi = t + 0.05;
    for (let i = 0; i < 50; i += 1) { const mid = (lo + hi) / 2; if (Z(lo) * Z(mid) <= 0) hi = mid; else lo = mid; }
    zeroes.push((lo + hi) / 2);
  }
}
console.log(zeroes.length, 'zeroes:', zeroes.slice(0, 10).map(z => z.toFixed(6)).join(' '), '…', zeroes.at(-1).toFixed(4));

const XMAX = 50;
const lambda = n => { for (let p = 2; p <= n; p += 1) if (n % p === 0) { let m = n; while (m % p === 0) m /= p; return m === 1 ? Math.log(p) : 0; } return 0; };
const waves = x => x - zeroes.reduce((sum, g) => sum + (2 * Math.sqrt(x) * (0.5 * Math.cos(g * Math.log(x)) + g * Math.sin(g * Math.log(x)))) / (0.25 + g * g), 0) - Math.log(2 * Math.PI) - 0.5 * Math.log(1 - x ** -2);

const X = x => 46 + (x * 574) / XMAX;
const Y = y => 318 - (y * 290) / XMAX;
const f = v => v.toFixed(1);
let stairs = `M${f(X(1))} ${f(Y(0))}`; let psi = 0;
for (let n = 2; n <= XMAX; n += 1) { const l = lambda(n); if (l) { stairs += `H${f(X(n))}`; psi += l; stairs += `V${f(Y(psi))}`; } }
stairs += `H${f(X(XMAX))}`;
let curve = '';
for (let x = 1.6; x <= XMAX + 1e-9; x += 0.04) curve += `${curve ? 'L' : 'M'}${f(X(x))} ${f(Y(waves(x)))}`;
const ticks = [10, 20, 30, 40, 50];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 350" role="img" aria-label="A staircase that climbs at every prime power up to 50, the straight line it follows, and a wavy curve built from thirty pairs of zeroes that traces the staircase.">
  <g class="fig-faint" stroke-width="1">${ticks.map(t => `<line x1="${f(X(t))}" y1="${f(Y(0))}" x2="${f(X(t))}" y2="${f(Y(XMAX))}"/><line x1="${f(X(0))}" y1="${f(Y(t))}" x2="${f(X(XMAX))}" y2="${f(Y(t))}"/>`).join('')}</g>
  <g class="fig-line" stroke-width="1"><line x1="${f(X(0))}" y1="${f(Y(0))}" x2="${f(X(XMAX))}" y2="${f(Y(0))}"/><line x1="${f(X(0))}" y1="${f(Y(0))}" x2="${f(X(0))}" y2="${f(Y(XMAX))}"/></g>
  <line class="fig-line" x1="${f(X(0))}" y1="${f(Y(0))}" x2="${f(X(XMAX))}" y2="${f(Y(XMAX))}" stroke-width="1.2" stroke-dasharray="5 4"/>
  <path class="fig-accent" d="${curve}" fill="none" stroke-width="1.5" stroke-linejoin="round"/>
  <path class="fig-ink" d="${stairs}" fill="none" stroke-width="1.5"/>
  <g font-size="15" text-anchor="middle">${ticks.map(t => `<text x="${f(X(t))}" y="${f(Y(0) + 22)}">${t}</text>`).join('')}</g>
  <g font-size="15" text-anchor="end">${ticks.map(t => `<text x="${f(X(0) - 8)}" y="${f(Y(t) + 5)}">${t}</text>`).join('')}</g>
  <text x="${f(X(XMAX))}" y="${f(Y(13))}" font-size="15" text-anchor="end">the count of prime powers</text>
  <text class="fig-accent-text" x="${f(X(XMAX))}" y="${f(Y(7))}" font-size="15" text-anchor="end">the trend minus thirty waves</text>
  <text class="fig-muted" x="${f(X(15))}" y="${f(Y(24))}" font-size="15" text-anchor="end">the trend</text>
</svg>
`;
await writeFile(new URL('explicit.svg', import.meta.url), svg);
