# Vibe Finder — notes for coding agents

A hand-built static site: one HTML file, one CSS file, fourteen ES modules.
No framework, no bundler, no `package.json`, no test runner. GSAP is the only
runtime library and it is vendored under `js/vendor/`.

Read [README.md](README.md) for the product and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for screens, state, scoring, the
sky-map renderer, motion, i18n, deployment and the manual smoke test.

## Hard rules

- Keep the pixel-arcade identity: pure `#000`, only the eight palette values
  from the top of `css/style.css`, Press Start 2P for headings and labels, the
  system mono stack for body copy. No gradients (the share-card checkerboard is
  the one exception), no rounded corners, no soft shadows, no grain or scanline
  overlays.
- Do not add a framework, build step, CDN script, analytics, backend or
  generative-AI feature without explicit approval.
- Keep `vibeWeights` keys aligned with `vibeThemes` and `skyAnchors` IDs. A new
  atmosphere needs a theme, weights, translations, a share slug, an anchor and
  a share-card tint — all six.
- Every user-visible Russian string needs an exact entry in
  `js/i18n/index.js`. Generated result copy stays in `describeResult()` and is
  rendered into `data-no-i18n` containers.
- Preserve the adaptive quiz and scoring semantics, the `?motion=` overrides,
  `prefers-reduced-motion`, keyboard and touch behavior, and the `#/share/`
  routes.
- A reload of `#/vibe` must restore the saved result from
  `vibefinder:result:v1`; validate and discard malformed records instead of
  rendering them. The sound toggle persists under `vibefinder:sfx:v1`.
- Scope listeners, timers and canvas loops to their screen and clean them up on
  exit. The result renderer must go idle after `settle()`.
- Bump the relevant `?v=` cache-busting strings when editing assets, vendored
  files or module imports.
- Serve the site over HTTP when checking it; `file://` breaks ES modules.

The manual smoke-test checklist lives in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#manual-smoke-test-checklist).
