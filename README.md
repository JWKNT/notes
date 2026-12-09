# Notes

Mathematical notes, published at [jehlp.net/notes/rh/](https://jehlp.net/notes/rh/).

## rh

Notes on the Riemann hypothesis and its 2026 proof, written as a story in 44 chapters and eight parts.

- `rh/page/tex/N.md` is the source of chapter N, and `rh/page/tex/parts.md` says what each part covers. The header of `rh/page/build.mjs` describes the syntax.
- `rh/N.md` is a plain-text copy of chapter N, made by `rh/page/tools/tex2plain.py`.
- `rh/index.html` and `rh/N/` are the built pages.

To build and publish, in `rh/page`:

```bash
npm install
node build.mjs && node tools/publish.mjs
```

The pages use STIX Two Text and STIX Two Math (SIL Open Font License 1.1) from `rh/fonts/`, and the theme of [jehlp.net](https://jehlp.net/site-theme/).
