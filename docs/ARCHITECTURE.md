# Vibe Finder — technical reference

> Deep-dive notes for whoever is editing the code. The human-facing intro is in
> the [README](../README.md).

**Live site:** [vibefinder.tech](https://vibefinder.tech)

Vibe Finder is a small, static, bilingual mood-quiz website. A visitor answers
10 adaptive questions, gets one of 14 atmosphere profiles, and sees where that
answer lands on a sky map of the 14 atmospheres. The result can be shared as a
theme-specific link.

The project is built with native HTML, CSS, and JavaScript modules. It has no
frontend framework, package manager, or build step. Only GSAP is vendored
locally under `js/vendor/`:

- **GSAP 3** — timeline orchestration for the intro, creation-to-result handoff,
  result reveal, share, and survey.

Interface sounds are generated live with the Web Audio API in `js/sfx.js`;
there are no audio files and no audio library.

The home screen is a low-resolution 2D starfield canvas. There is no WebGL
requirement and no moon: the old moon modules and textures are gone.
Press Start 2P is bundled locally under
`fonts/pressstart2p/` (SIL OFL 1.1).

There is no CDN dependency and no bundler. Keep the static architecture unless
a change specifically requires a different one.

## Contents

- [Product flow](#product-flow)
- [Current feature status](#current-feature-status)
- [Repository map](#repository-map)
- [Run locally](#run-locally)
- [Application architecture](#application-architecture)
- [Question data and scoring](#question-data-and-scoring)
- [Atmosphere data and share routes](#atmosphere-data-and-share-routes)
- [Sky map and history](#sky-map-and-history)
- [Localization](#localization)
- [Motion, canvas, and audio](#motion-canvas-and-audio)
- [Accessibility and responsive behavior](#accessibility-and-responsive-behavior)
- [Deployment and cache busting](#deployment-and-cache-busting)
- [Maintenance rules](#maintenance-rules)
- [Manual smoke-test checklist](#manual-smoke-test-checklist)

## Product flow

1. **Home:** a full-screen pixel starfield with a typed title and one button.
   The profile menu (language, Discord) sits in the top-right corner.
2. **Quiz:** 10 questions are selected from the question bank. The next
   question is adaptive: it is chosen to help distinguish between the leading
   atmosphere candidates. Users can go back and change a previous answer.
3. **Creation:** the same sky map used on the result appears at a smaller scale.
   Fourteen pixel blocks switch on, travel to their fixed anchor positions, and
   a pink marker is born and steps to the answer's place between them.
4. **Result:** the sky map settles into the result screen. The generated
   headline and lead name the nearest stars, followed by the atmosphere
   description. When past days exist, a toggle under the map shows or hides
   their dotted trail; on a first visit the history strip is absent entirely.
   The result lives at `#/vibe` and is restored from the saved record on reload.
5. **Share:** a stable hash route displays a share card for the selected
   atmosphere, with a small map that lights only the leader star. The result
   menu shares the same URL in one step: the native share API when available,
   otherwise the clipboard. A direct `#/share/` load keeps the share card and
   its own share button.

The quiz answers stay in memory for the current run, but the last completed
result is saved under `vibefinder:result:v1` so `#/vibe` survives a reload. A
malformed record is discarded and falls back to home. The result history keeps
one point per local day under `vibefinder:sky:history:v1`.

## Current feature status

The application contains 14 atmosphere definitions and 10 questions, each
with 4 answer options. All 14 atmospheres have a visible description and a
place on the result sky map. There are no mini-games and no “under
development” results.

## Repository map

```text
index.html                  Static markup for every screen and shared menu
css/style.css               Design tokens, responsive layout, themes, effects
js/app.js                   Screens, quiz flow, scoring integration, sky map
                            handoff, result interaction, sharing, sound cues
js/sfx.js                   Web Audio interface blips (no files, no library)
js/motion.js                GSAP feature detection, reduced-motion policy,
                            timeline helpers
js/sky-map.js               Sky map geometry, generated result copy, pixel
                            canvas renderer, share mini-map
js/starfield.js             Home and survey starfield, typewriter, press boost
js/wipe.js                  4 px-cell diagonal pixel wipe for home -> survey
js/intro.js                 First-visit black curtain and skip behavior
js/i18n/index.js            Russian/English string catalog and DOM translation
js/data/questions.js        Question text, options, and vibe weights
js/data/scoring.js          Score calculation, ranking, adaptive next question
js/data/themes.js           Atmosphere metadata and share-slug mapping
js/data/skyAnchors.js       Fixed 14-star anchor table for the sky map
js/data/history.js          One-point-per-day result history and storage guard
js/data/result.js           Saved last result and its validation guard
js/vendor/                  Locally vendored GSAP plus its license notice
img/                        Favicons, touch icon, README screenshots
fonts/pressstart2p/         Local Press Start 2P WOFF2 subsets and OFL licence
docs/ARCHITECTURE.md        This technical reference
vercel.json                 Static deployment headers and cache policy
```

The production app has no `package.json`, build output, test runner, or
installed dependency directory. Vendored browser libraries are loaded with
plain script tags.

## Run locally

Serve the repository root over HTTP. Do **not** open `index.html` with a
`file://` URL: native ES-module imports and browser APIs may fail in that
context.

With Python installed:

```sh
python -m http.server 8000
```

On Windows, `py -m http.server 8000` is also common. Then open
`http://localhost:8000`.

No install step is needed for the production app.

## Application architecture

### Screens and DOM contract

`index.html` contains all screens up front. `js/app.js` switches visibility by
toggling the `.active` class and setting `data-active-screen` on `.page-shell`.
The main screen registry is:

| Screen key | Element | Purpose |
| --- | --- | --- |
| `home` | `#home-screen` | Cosmic hero and profile menu |
| `survey` | `#survey-screen` | Adaptive questionnaire, progress, ambient starfield |
| `creation` | `#creation-screen` | Sky map formation and handoff |
| `vibe` | `#vibe-screen` | Sky map result, generated copy, description |
| `share` | `#share-screen` | Share card opened by a hash route |

The JS modules query DOM elements by ID and CSS class. Preserve these IDs and
the screen structure when changing markup, or update all corresponding
selectors in `js/app.js`.

### Main state

The `state` object in `js/app.js` stores:

- `order`: question IDs in the order presented during this run.
- `stepIndex`: current position within that order.
- `answers`: selected option index for each question ID.
- `history`: snapshots used by the back button.
- `activeVibe`: the current result key.
- `activeRanked`, `activePoint`, `activeTop`: the scored ranking, computed map
  point, and named star ids for the current result.
- `skyHistory`: past-day entries drawn under the map (today's entry is the
  marker itself).
- `historyVisible`: whether the past-day layer is shown.
- `vibeFeedbackTimer`: pending timeout that clears the result share feedback
  message.
- `shareVibeKey`: the key currently rendered on the share screen.

`surveyLocked` prevents double submissions while an answer transition is in
progress. Creation timelines, result timelines, the sky-map renderers and
pointer parallax are explicitly cleaned up when leaving their screens. The
result map is not draggable; on a fine pointer it only follows the cursor with
a small parallax.

### Main flow functions

- `resetSurvey()` clears the in-memory quiz state and opens the first question.
- `handleAnswersClick()` validates the clicked option and forwards it to
  `applyAnswer()`.
- `applyAnswer()` records a history snapshot, stores the choice, selects the
  next question, and finishes the quiz after the last answer.
- `determineVibe()` calls `rankVibes()`, `computePoint()`, records today's
  history entry, saves the result for `#/vibe`, and starts the creation
  sequence.
- `startVibeCreation()` builds the creation timeline or the reduced-motion
  fallback.
- `handoffToResult()` renders the result, sets the `#/vibe` route, swaps screens
  in one frame, and starts the result reveal.
- `renderVibe()` writes the description, generated copy, labels, history, and
  renderer data. There is no body palette class: the share card is tinted
  through `#share-screen[data-vibe]`, and the result stays pure black.
- `formatResult()` renders the localized headline, lead, screen-reader text, and
  the three map labels. It runs again on `vibe-language-change`.
- `restoreStoredResult()` rebuilds the result state from the saved record,
  renders it, and settles the map without replaying the creation sequence.
- `handleHashRoute()` handles `#/share/<slug>`, `#/vibe`, and `#home`. The home
  route never jumps to a saved result automatically.
- `performReturn()` resets result/quiz state and returns to the home screen.

## Question data and scoring

`js/data/questions.js` is the source of truth for the questionnaire. Each item
has this shape:

```js
{
  id: 'mood',
  text: 'How are you feeling?',
  options: [
    {
      label: 'Calm',
      vibeWeights: { cosmos: 3, zen: 2 },
    },
  ],
}
```

Important invariants:

- Question IDs must be unique. `questionIndexById` uses them to find the
  current question.
- The current quiz has 10 questions and 4 options per question.
- Each option maps to one or more IDs from `vibeThemes` using `vibeWeights`.
- Weights should be non-negative numbers. Larger values make an answer more
  strongly associated with an atmosphere.
- Keep the answer wording consistent with its weights. A label change can
  change user behavior even if the scoring data stays the same.
- Every question and answer string needs an exact translation entry in
  `js/i18n/index.js`.

### Ranking algorithm

`rankVibes(answers)`:

1. Sums each selected option's weights for every atmosphere.
2. Computes a maximum possible score for each atmosphere by taking its
   strongest weight in each question.
3. Normalizes the raw score by that maximum.
4. Calculates a specificity tie-breaker as the sum of squared selected
   weights.
5. Sorts by normalized score, specificity, last matching question, and finally
   atmosphere ID.

`selectNextQuestion(answers, usedIds)` is adaptive. It identifies atmospheres
near the current leader (within `CANDIDATE_MARGIN`), compares unanswered
questions by how well their options separate those candidates, and applies a
small preference for earlier questions:

1. With no answers yet, it returns index `0`.
2. If the leading normalized score is positive, the candidate set contains
   atmospheres no more than `0.18` below it. If the leader is zero, all
   atmospheres are candidates. If the set has fewer than two members, the top
   three ranked atmospheres are used.
3. For each unused question, the code sums the difference between the
   strongest and weakest candidate weight across each answer option
   (`spread`). It also sums the option weights (`totalWeight`).
4. The question score is
   `spread * 3 + totalWeight * 0.25 - orderGap * 1.5`, where `orderGap` is
   the distance from the earliest unused question.
5. The highest-scoring question wins. Near-ties keep the earlier candidate
   because the comparison uses a small epsilon.

It returns a question index, or `-1` if none remain. The app has a fallback
search in `applyAnswer()` in case no index is returned.

If you change the number of questions, also review:

- the initial progress-bar values in `index.html`;
- `questions.length`-dependent quiz flow and the back/history behavior;
- the adaptive selection edge cases;
- the description in the HTML metadata and this file.

## Atmosphere data and share routes

`js/data/themes.js` exports `vibeThemes`, `vibeShareSlugs`, and
`vibeKeysByShareSlug`.

Current atmosphere IDs:

| ID | English title |
| --- | --- |
| `cosmos` | Lost in Space |
| `solar` | Charged Up |
| `neon` | Neon |
| `forest` | Secluded |
| `night` | Night |
| `melancholic` | Melancholic |
| `zen` | Zen |
| `chaotic` | Chaotic |
| `happy` | Positive |
| `mysterious` | Mysterious |
| `creative` | Inspired |
| `nature` | Natural |
| `retro` | Nostalgic |
| `cozy` | Cozy Vibes |

Each theme has a `title`, a `titleGen`, and a `description`. `titleGen` is the
Russian genitive form used after «примесью» and «каплей» in the result lead
(`Затерянного в космосе`, `Меланхоличного`); it is not translated, because
English uses the nominative title in the same slot. Share slugs must remain
unique and URL-safe because the route parser accepts lowercase letters, digits,
and hyphens:

```text
#/share/<share-slug>
```

When adding or renaming an atmosphere, update all of the following together:

1. `vibeThemes` and the share-slug maps in `js/data/themes.js`;
2. answer weights in `js/data/questions.js`;
3. English translations in `js/i18n/index.js`;
4. its share tint rules in `css/style.css` (`#share-screen[data-vibe=…]`);
5. a fixed anchor in `js/data/skyAnchors.js` (same id, `x`/`y` in the unit
   square, and a hand-set label `side`);
6. any tests or documentation that enumerate atmosphere IDs.

The share card keeps its per-vibe tint through `#share-screen[data-vibe=…]`:
each vibe picks one of the eight palette colours as its accent, and the tint is
a low-opacity checkerboard rather than a gradient. The card carries the
`VIBE FINDER` wordmark, a 24-cell mini-map (4 px cells) with only the leader
star lit, and a 44 px return control. The result screen deliberately has no
tint: it is one black sky with a single pink point.

## Sky map and history

`js/sky-map.js` owns both the geometry and the canvas renderer.

- `computePoint(ranked)` turns the normalized scores into shares with
  `share_i = norm_i ** 1.8 / Σ norm_j ** 1.8`, then takes the weighted anchor
  average. A point within `0.02` of the anchor centroid is the no-signal case;
  otherwise it is clamped to `[0.08, 0.92]` and pushed at least `0.035` units
  away from the nearest anchor.
- `describeResult(ranked, top, locale)` builds the headline, lead, sentence, and
  screen-reader text for Russian or English from one copy table. It never uses
  numerals, so no plural forms are needed. `top` contains the named stars:
  the leader, the runner-up when `share₂ / share₁ ≥ 0.55`, and a third when
  `share₃ ≥ 0.6 × share₁`. Russian leads put the named runner-up and third star
  in `titleGen` after «примесью» / «каплей»; the headline, the pair form, and
  the screen-reader sentences keep the nominative `title`.
- `formatHistoryLabel(locale, count)` uses the separator form
  `Прошлые дни · N` / `Past days · N`.
- `createSkyRenderer()` mounts one canvas. `setData()` stores the ranking and
  point, `setVisual()` drives the creation and result stages, `settle()` draws
  the final frame, and `stop()`/`destroy()` release observers and listeners.
- `drawShareMap(canvas, leaderId)` draws the small share-card map: all 14
  anchors dim, only the leader lit.

The renderer is a low-resolution square canvas (4 CSS pixels per canvas pixel,
capped at 170 cells) upscaled with `image-rendering: pixelated`. It draws a
static faint starfield, the 14 anchors as fixed 2×2 blocks (brightness, never
size, follows the score), dotted hairlines, one pink marker with a pixel-built
glow sprite, and past days as small squares joined by a dotted path. Marker and
line positions are pixel-rounded and update at display rate. There is no idle
breathing, no timer and no frame loop after `settle()`; the result screen is
completely static until the pointer moves, which only shifts the sky and labels
by a few pixels on a fine pointer.

At ≥900 px the result shell is centred inside the screen's 110 px top / 26 px
bottom padding, so it sits slightly below the viewport centre; the map grows to
620 px; the copy column is narrower than the map. At ≤600 px the reading order
is tag → headline → lead → map → description → history, and only the leader's
10 px map label is shown (the prose names the other stars). Result body copy
uses `text-wrap: pretty`.

`js/data/history.js` stores one entry per local day under
`vibefinder:sky:history:v1`, replaces a later run on the same day, and caps the
list at 90 entries. Every storage access is guarded: a blocked or corrupt store
behaves like an empty history, with no banner and no throw. A direct
`#/share/...` load never records a run.

`js/data/result.js` stores the last completed result under
`vibefinder:result:v1` (schema version, vibe id, ranked ids with normalized
scores, point, named stars, answers, and a timestamp). `readResult()` checks
every field before returning; a malformed record is removed and treated as
missing, so `#/vibe` falls back to home instead of rendering a broken sky.

The result map is optional decoration. If `getContext('2d')` returns null, the
canvas is hidden and the heading, labels, and text remain.

## Localization

Russian is the source language; English is the second locale. The translation
catalog in `js/i18n/index.js` is keyed by the **exact Russian UI string**.

The i18n module:

- stores the selected locale in `localStorage` under `vibefinder:lang`;
- updates `<html lang>`;
- translates text nodes and selected attributes (`aria-label`,
  `aria-description`, `placeholder`, `title`, and `alt`);
- observes newly inserted or changed DOM nodes with a `MutationObserver`;
- ignores text and attributes inside `[data-no-i18n]` containers, including
  `aria-label` mutations made by generated-copy code.

When adding dynamic user-facing text, write the Russian source string into the
DOM and add its exact key/value to `translationCatalog`. Do not write the
English translation directly from application code; that breaks switching
back to Russian. Keep button labels, question text, aria labels, errors, and
share feedback translated as well.

Generated result copy is the exception: whole sentences are built by
`describeResult()` for the requested locale, rendered by `formatResult()`, and
re-rendered on `vibe-language-change`. Those containers are marked
`data-no-i18n` so the exact-string observer never caches an English sentence as
a Russian source. Do not add sentence fragments to `translationCatalog`; only
the 14 atmosphere titles are looked up there for the map labels.

The home profile menu and the result menu both switch the language. The result
buttons call `setLanguage()`, which translates the tree and dispatches
`vibe-language-change`; the app then re-renders the generated copy, map labels,
and map `aria-label` in place, without a reload.

## Motion, canvas, and audio

### Reduced-motion controls

The site honors `prefers-reduced-motion` and supports URL overrides:

- `?motion=off`: disable/reduce motion and clear a stored forced-motion value.
- `?motion=on` or `?motion=force`: force motion on and remember that choice.

The small inline script near the top of `index.html` sets this before the
application starts to avoid an initial animation flash. `?intro=` is also read
in that inline script, so `?intro=none` never shows the fallback black veil
before `js/intro.js` loads. `reducedMotionPref()` in `js/app.js`,
`prefersReducedMotion()` in `js/motion.js`, `js/intro.js` and
`js/starfield.js` all honor the same override. CSS applies a hard `0.01ms`
animation/transition cap for explicit motion-off and OS reduced-motion users;
`html[data-motion="force"]` opts out of that media cap, so `?motion=on` /
`?motion=force` really runs CSS animations, the typewriter caret and the
starfield even when the OS asks for reduced motion. The starfield and wipe also
perform their own runtime checks.

The cinematic intro can be forced with `?intro=full`, `?intro=short`, or
`?intro=none`. Otherwise it is full on the first visit and short on later home
visits. It is skipped for share and saved-result (`#/vibe`) routes and for
reduced-motion users unless an intro mode is explicitly requested. The visit
marker is `vibefinder:entrance:v1`.

### Home starfield

`js/starfield.js` owns both starfield canvases: home and survey. There is no
WebGL and no moon.

- `#starfield` is a low-resolution canvas: one canvas pixel is 4 CSS pixels,
  upscaled with `image-rendering: pixelated`. Stars project from a vanishing
  point, fade in with depth, and leave a `rgba(0,0,0,0.11)` trail.
- The approved smooth variant is used: cruise speed `0.42`, star count
  `round(W*H/170)` capped at 280 and halved on phones, ~30% alpha per star
  (pink ~0.38, about 4% of stars), colours `196,204,222` / `130,160,225` /
  `240,140,190`, a 1 px head dot, and a pointer-shifted vanishing point (±9%).
  Any `pointerdown` while home is active boosts to `1.45` for 700 ms and then
  decays; reduced motion disables the boost.
- The loop runs at display refresh (a 30 fps cap doubled the trail length and
  was removed), allocates nothing per frame, and runs only while its screen is
  active and the tab is visible.
- `#survey-starfield` mounts the same field behind the questionnaire at 60% of
  the home star count and a slower `0.16` cruise, with no pointer parallax and
  no press boost. It is fixed to the viewport, sits under the opaque card, and
  runs only while `survey` is the active screen; reduced motion draws one
  static frame and schedules no frames.
- The title types at 75 ms per character with a blinking block caret only on
  the first home arrival when the intro is `full`. On a return, and whenever the
  intro is `short`/`none`, the title is complete and the button is visible at
  once (≤800 ms). The block stays vertically centred, with a 12 px wordmark,
  26 px brand-to-title gap and 30 px title-to-button gap.
- Reduced motion draws one static star frame, the full title, and the button
  immediately.
- The whole site has no scanline or grain overlays; every empty region stays
  pure `#000`.

### Pixel wipe

`js/wipe.js` renders a canvas whose grid is derived from the viewport at the
product's 4 CSS px atom (360×225 cells at 1440×900, 90×200 at 360×800). It is
used only for **home → survey**, where nothing is shared between the two
screens. Cells fill along the diagonal in 16 discrete steps, 360 ms in and
300 ms out (30% shorter under 600 px), so each cell stays square and the whole
transition is around 660 ms. The overlay is driven by one reusable `ImageData`
buffer, so it allocates nothing per step. Under reduced motion the swap is
instant.

### GSAP-managed motion

`js/motion.js` runs before the intro and exposes a single `motion` state. When
GSAP is present and motion is allowed, it adds `html.motion-gsap`, sets shared
GSAP defaults to a stepped easing, disables the matching CSS keyframe
orchestrations, and leaves simple hover/focus states alone.

GSAP timelines currently own:

- the black intro curtain in `js/intro.js`;
- the creation sky-map formation and the result handoff;
- the result and share reveals;
- the survey question leave/enter sequence;
- menu entry polish.

Spatial eases use `steps()`; text fades run linear at display rate. Nothing
user-facing updates slower than about 30 times per second: the copy reveal
measured ~38–40 opacity changes/s, the creation canvas ~74 draw calls/s, and the
wipe ~61 overlay updates/s. The wipe and the starfield are plain rAF loops, not
GSAP.

CSS remains the right layer for hover, focus and press. `js/sky-map.js` owns
the result canvas and does not run a frame loop once settled.

If GSAP is unavailable, or motion is reduced, the class is not added and the
CSS fallback/reduced-motion rules run instead. The creation sequence then shows
a complete static map and swaps to a complete result. Do not make markup depend
on an inline style being present after a timeline is killed; always restore a
visible final state.

### Intro and result transition

`js/intro.js` controls the black curtain and removes its event listeners and
timers when finished, skipped, or when the page is hidden. `startVibeCreation()`
in `js/app.js` drives the shared sky map: fourteen pixel blocks switch on in a
deterministic scatter, step to the fixed anchors, pulse, and a pink marker is
born and travels to the answer's point at display rate (the canvas positions
are pixel-rounded, not coarse keyframes). The creation and result use the same
renderer state, and the screen swap is a manual FLIP (measure, retarget,
invert, tween to zero in 24 steps). The creation screen is hidden in the same
frame the result map covers it, so no overlay is needed.

Only **home → survey** uses the wipe. **Survey → creation** cross-fades the
survey card over the sky already forming in place. **Creation → result** is one
continuous object: the result map (a single element, never re-created) is
inverted over the creation canvas, the creation screen is hidden in the same
frame, and the map settles to the result composition with a slight stepped
scale and vertical shift. **Result → home** and **result → share** cross-fade
the outgoing screen over the incoming one; they never cover the viewport with
black. Under reduced motion all of these are instant.

The creation-to-result FLIP uses 24 discrete steps. The map element itself is
the camera: it scales and translates from the creation canvas to its place in
the result composition, so the move reads as a settle rather than a zoom in
place.

Any `pointerdown` or `keydown` during the sequence, or a `visibilitychange`,
jumps to the end. Keep every stage cancellable through `cancelVibeCreation()`.

Result and share reveals use GSAP's `autoAlpha`, so hidden controls are also
removed from the tab order until they become visible. A `visibilitychange`
handler completes an in-flight reveal when the tab returns.

### Audio

Interface sounds are synthesized by `js/sfx.js` with the Web Audio API; there
are no audio files. The context is created lazily on the first `pointerdown` or
`keydown` and resumed if suspended, so iOS can start it. Every blip is an
oscillator with a 5 ms attack and a 60–150 ms decay into a master gain (`0.35`)
and a 3500 Hz lowpass — never a hard cut. Repeats of the same sound within
30 ms are skipped, and the module never schedules more than three concurrent
voices. The presets are plain data at the top of the module: `click`
900→700 Hz, `select` 500→900 Hz, `back` 700→400 Hz, a three-note `result`
arpeggio (440→660→880 Hz), and an `error` 200→120 Hz fallback. Buttons play
`click`, options play `select`, the back button plays `back`, and the creation
sequence starts `result`.

Sound is independent of motion: `?motion=off` and reduced motion still play the
blips, because that preference is about movement, not sound. A missing, blocked,
or throwing `AudioContext` makes the site silent without logging errors or
affecting any screen.

The interface sound can be muted from the home profile menu or the result menu.
`sfx.setEnabled()` persists `'on'`/`'off'` under `vibefinder:sfx:v1`,
`sfx.isEnabled()` reports the current value, and `play()` returns immediately
while muted. A blocked store keeps the choice for the current visit only.

### Library choices

The runtime set is deliberately small because the app is a static, mobile-first
site:

| Candidate | Decision | Reason |
| --- | --- | --- |
| GSAP | **Used** | One cancellable timeline replaces duplicated CSS/JS delay chains for the intro, creation, result, share, and survey. |
| canvas-confetti | **Not used** | The result screen has no mini-games or celebration bursts, and the file was removed with the other unused vendor code. |
| Phaser / PixiJS | **Not used** | The result is a single 2D canvas, not a game. A game engine would add hundreds of KB for no benefit. |
| Three.js / tsParticles | **Not used** | The home is a 4-px-per-pixel 2D starfield. A 3D engine would add hundreds of KB for less character. |
| Lenis / ScrollTrigger | **Not used** | The app uses nested per-screen scroll containers and has no scroll-driven animation. Native scrolling is more predictable and keeps touch behavior intact. |
| Flip | **Not used** | The creation-to-result handoff is a small manual FLIP (measure, invert, tween to zero); core GSAP is enough. |
| i18next | **Not used** | The exact-Russian-string catalog and DOM observer are smaller and already cover dynamic content. |

Vendored license notices live in `js/vendor/LICENSES.md`.

## Accessibility and responsive behavior

Existing accessibility behavior includes:

- native buttons and links for interactive controls;
- keyboard focus styles and Escape handling for menus;
- ARIA labels, `aria-expanded`, `aria-pressed`, and a quiz progress bar
  (visually ten squares, driven by the same `role="progressbar"` values);
- live regions for inserted answers and share feedback;
- a labelled result map with a screen-reader description of the named stars;
  `#vibe-map` is `data-no-i18n`, so its generated `aria-label` follows the
  active locale;
- a native history toggle with `aria-pressed`;
- a result menu with sound and language controls, each a 44 px target; the
  share action reports clipboard success through a live region;
- reduced-motion and forced-colors styles;
- touch targets and layouts adjusted at mobile breakpoints.

Preserve these behaviors when changing the UI. The map canvas is decorative
and `aria-hidden`; the three labels are real DOM text (10 px, and only the
leader's on phones), and the heading, lead, and hidden summary carry the same
information. After every answer focus moves to the new question heading, and
opening the profile or result menu focuses its first item, so keyboard and
screen-reader users do not drop to `body`. Do not rely on color alone to
indicate selection, and do not add motion that ignores the reduced-motion
controls.

## Deployment and cache busting

The app is deployed as static files from the repository root using Vercel.
`vercel.json` sets security headers and cache policies:

- HTML is revalidated rather than cached indefinitely.
- CSS and JS use short-lived caching with revalidation.
- Fonts use long-lived immutable caching.
- Images use short-lived caching with stale-while-revalidate.

The source currently uses manual `?v=...` cache-busting query strings in
`index.html`, vendor script tags, module imports, fonts, and images.
When editing an asset, vendor file, or module import, review and increment the
relevant version string. Do not remove this scheme unless deployment caching is
changed and verified. Vendored libraries are listed with their licenses in
`js/vendor/LICENSES.md`.

## Maintenance rules

Before editing, inspect the relevant HTML, CSS, JS data, and existing
accessibility/reduced-motion behavior. This is a small hand-built static app,
not a React application.

- Keep changes focused and consistent with the pixel arcade identity: pure
  black, the eight palette values only, Press Start 2P for headings/labels and
  the system mono stack for body copy. No gradients except the share-card
  checkerboard, no rounded corners, no soft shadows, and no scanline/grain
  overlays.
- Do not add a framework, build system, CDN script, analytics, backend, or
  generative-AI feature without explicit approval. GSAP is the only loaded
  runtime library; there is no audio library. Add another library only when it
  clearly replaces more code than it costs.
- Preserve the adaptive quiz and scoring semantics unless the task explicitly
  asks to change them.
- Keep `vibeWeights` keys aligned with `vibeThemes` IDs and `skyAnchors` IDs.
- Update exact i18n entries whenever user-visible Russian strings change.
  Generated sky-map copy stays in `describeResult()` and is rendered into
  `data-no-i18n` containers.
- Keep event listeners, timers, and canvas loops scoped to their screen and
  clean them up when leaving it. The result renderer must not keep a frame
  loop running after it settles.
- Preserve the `?motion=` overrides, `prefers-reduced-motion`, keyboard
  support, touch support, and share URL behavior.
- Avoid making atmosphere prompts or descriptions more abstract or
  “AI-sounding”; prefer short, natural wording.
- Use a local HTTP server for browser checks; do not test by opening the HTML
  file directly.
- The repository has no automated test runner. Run the manual checklist below
  after functional changes.

### Common change recipes

**Change a question or answer**

1. Edit the question in `js/data/questions.js`.
2. Keep its ID stable unless all references are updated.
3. Preserve or intentionally revise the associated `vibeWeights`.
4. Add exact English translations in `js/i18n/index.js`.
5. Check that the result still has 10 questions, four options each, and no
   unknown vibe IDs.

**Add a new atmosphere**

1. Add its theme object (`title`, `titleGen`, `description`) and unique share
   slug in `js/data/themes.js`.
2. Add weights for it in `js/data/questions.js`.
3. Add translations for its title/description in `js/i18n/index.js`.
4. Add its `#share-screen[data-vibe=…]` tint rules in `css/style.css`; the
   result screen stays black and has no per-vibe background.
5. Add its fixed anchor `{ x, y, side }` in `js/data/skyAnchors.js`.
6. Verify both the direct share route and the normal quiz result, including the
   leader-only label at 360 px and the no-overlap pass at wider sizes.

**Change a route or share card**

Keep `vibeShareSlugs`, `vibeKeysByShareSlug`, `sharePageUrl()`, and
`handleHashRoute()` in sync. Test a direct URL such as
`/#/share/night-walk`, a valid slug, and an unknown slug, plus reloading a
saved `/#/vibe` and opening `/#/vibe` with no record.

**Change an animation**

1. Decide whether it is orchestration (timeline) or a simple hover/focus
   effect. Keep simple effects in CSS; use `motionState.gsap` for orchestration.
2. Add a matching `html.motion-gsap` CSS override so the old keyframes cannot
   fight the timeline.
3. Preserve the CSS/reduced-motion fallback and make the final visible state
   reachable if a timeline is cancelled.
4. Kill timelines and tweens on screen exit; never leave focusable content
   invisible.
5. For the sky map, tween a small proxy object and call `renderer.setVisual()`;
   do not add a second permanent frame loop.
6. Bump the relevant `?v=` strings in `index.html` and module imports.

## Manual smoke-test checklist

1. Serve the site over HTTP and load the home screen with no console errors.
   Confirm the starfield runs, the title types on the first full-intro arrival,
   and the button appears at the end. Return home later and confirm the title is
   complete and the button is visible within 800 ms.
2. Start the quiz, answer all 10 questions, go back once, change an answer,
   then complete it. Going back must show the previous answer selected and
   editable.
3. Confirm the creation map switches on, the sky stays on screen through the
   handoff (no black cover), and the result shows the generated headline, lead,
   description, labels, and history state.
4. Switch the language from the profile menu on the home screen, then complete
   the quiz and check the result: the generated sentence and the map's accessible
   name must follow the locale, as must the headline, lead, and labels. Open the
   result menu, switch to English and back to Russian, and confirm the visible
   copy, map labels, description, and menu items all change in place. The home
   title is already complete in the new language.
5. Open the result menu and share in one step. With a native share sheet the
   browser receives the `#/share/<slug>` URL; without it the URL is copied and
   «Скопировано!» appears under the menu button. The screen must stay on the
   result, not navigate to the share card. Then open a direct
   `#/share/night-walk` URL (no marker, no history write), confirm the share
   map lights only the leader star, the card has the wordmark and the return
   control, and an invalid slug shows the unknown-vibe state.
6. Reload on `#/vibe` and confirm the same headline, lead, labels, and marker
   position return. Replace `vibefinder:result:v1` with invalid JSON (and then
   with a wrong vibe id), reload `#/vibe`, and confirm the site lands on home
   with no console error and the bad record removed. Opening the plain home URL
   must never jump to a stored result.
7. Toggle the sound item in the home profile menu and in the result menu.
   Confirm the label and `aria-checked`/`aria-pressed` change, every blip stops
   immediately, the choice survives a reload, and unmuting brings the blips
   back.
8. Toggle «Прошлые дни · N» and confirm the dotted history layer appears and
   disappears. On a fresh store confirm the history strip and toggle are absent
   entirely (no empty-state text).
9. Press and drag on the result map with a mouse and with touch: the map must
   not take a drag offset and must not snap back. On a fine pointer the sky and
   labels still follow the cursor with a small parallax; under
   `?motion=off` or OS reduced motion there is no parallax.
10. Check `?motion=off`, `?motion=on`, `?motion=force`, `?intro=full`,
    `?intro=short`, and `?intro=none`. `?motion=off` must show a complete static
    home and result with no wipe and no typewriter. `?motion=force` must still
    run CSS animations, the caret and the starfield even when the OS asks for
    reduced motion.
11. Check 360, 768, and 1440 px widths for clipping, label overlap, and a
    horizontal scrollbar. At 360 the result order is tag → headline → lead → map
    → description → history, and only the leader map label is shown; every
    result-menu control must be at least 44 px. The survey panel top must vary
    by no more than 4 px across the ten questions. Wipe cells must stay 4×4 at
    every width. Confirm there are no scanline/grain overlays and an empty
    region samples `#000`. Check keyboard focus visibility, the heading focus
    after each answer, the first-item focus when a menu opens, and
    `prefers-reduced-motion`.
12. Temporarily block `js/vendor/gsap.min.js` and confirm the static creation
    and result remain usable (no invisible controls). Temporarily remove or
    throw from `window.AudioContext` and confirm the interface stays silent and
    usable.
13. Let the result settle, then check that no animation frame or timer keeps
    running (DevTools Performance: the page should go idle).
14. During the reveal, count updates: the result copy should update ≥30 times/s,
    the creation canvas ≥30 times/s, and the wipe should keep 16 steps over about
    360 ms in and 300 ms out.
15. Click an answer, a button, and the back arrow: each plays one quiet
    synthesized blip, and finishing the quiz plays the `result` arpeggio. The
    network panel shows no `/audio/` or `howler.min.js` request, and the first
    gesture creates exactly one `AudioContext`.
