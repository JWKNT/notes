# Notes on the extended Riemann hypothesis

[Read the notes](https://jehlp.net/notes/rh/) on the proposed proof for Dedekind zeta functions in [OpenAI’s December 11, 2026 preprint](https://github.com/openai/math/blob/2c4c41bc28c6b9ea621a8ca587988cfff55c269c/preprints/The-extended-Riemann-hypothesis-for-Dedekind-zeta-functions-December-11-2026/paper.pdf).

The 36 chapters and four appendices follow *The Extended Riemann Hypothesis for Dedekind Zeta Functions – Prime sums, tensor inequalities and independent digits*. The notes keep the exposition’s equation and theorem numbers. The preprint uses different numbers. [Appendix D](https://jehlp.net/notes/rh/40/) maps the chapters to the preprint and lists the inputs used without full proofs.

For a short route, start with [the digit example](https://jehlp.net/notes/rh/2/), compare [the two bounds](https://jehlp.net/notes/rh/12/) and read [the conclusion](https://jehlp.net/notes/rh/36/).

## Editing

- Edit `rh/page/tex/N.md` for a chapter or `rh/page/tex/parts.md` for a part introduction. Files 37 through 40 correspond to appendices A through D.
- See the header of `rh/page/build.mjs` for the markup. For example, `[[6#eq-prime-excess|(6.4)]]` links to equation (6.4). The build checks reference targets and renders TeX as MathML.
- The diagrams in `rh/page/figures/` use inline SVG. The pages use STIX Two Text and STIX Two Math (SIL Open Font License 1.1) and the [jehlp.net theme](https://jehlp.net/site-theme/).

## Building

From the repository root, use Node.js, npm and Python 3.

```sh
cd rh/page
npm install
npm run build
bash tools/check-plaintext.sh
```

The build writes the first chapter to `rh/index.html` and subsequent chapters to `rh/N/index.html`. It also writes UTF-8 text copies to `rh/N.md`. Keep the generated files with the sources when committing. GitHub Pages publishes the repository root on `main`.
