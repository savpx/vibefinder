# Vibe Finder

> Find your vibe.

**Live site:** [vibefinder.tech](https://vibefinder.tech)

Vibe Finder is a small, static, bilingual mood-quiz website. A visitor answers
10 adaptive questions, gets one of 14 atmosphere profiles, can explore the
result, and can share a theme-specific link.

The project is built with native HTML, CSS, and JavaScript modules. It has no
frontend framework, package manager, or build step. A small set of runtime
libraries is vendored locally under `js/vendor/`:

- **GSAP 3** — timeline orchestration for the intro, creation, result, share,
  survey, and screen transitions;
- **Howler.js** — audio playback and Web Audio gain fades;
- **canvas-confetti** — a short celebration burst on match-3 combos.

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
- [Localization](#localization)
- [Motion, canvas, and audio](#motion-canvas-and-audio)
- [Mini-games](#mini-games)
- [Accessibility and responsive behavior](#accessibility-and-responsive-behavior)
- [Deployment and cache busting](#deployment-and-cache-busting)
- [Guidelines for AI coding agents](#guidelines-for-ai-coding-agents)
- [Manual smoke-test checklist](#manual-smoke-test-checklist)

## Product flow

1. **Home:** users can start the quiz or open the profile menu. The page is a
   full-screen cosmic hero with a large moon horizon and pointer/scroll motion.
2. **Quiz:** 10 questions are selected from the question bank. The next
   question is adaptive: it is chosen to help distinguish between the leading
   atmosphere candidates. Users can go back and change a previous answer.
3. **Creation:** a constellation animation and transition sound play while the
   result is prepared.
4. **Result:** the page shows the selected atmosphere, description, palette,
   and a mini-game with rotating quotes for the Night and Cosmos atmospheres.
5. **Share:** a stable hash route displays a share card for the selected
   atmosphere. The native share API is used when available; otherwise the app
   copies a share message and URL to the clipboard.

The quiz state exists in memory only. Answers and the current result are not
saved across reloads.

## Current feature status

The application contains 14 atmosphere definitions and 10 questions, each
with 4 answer options. The `night` atmosphere has a complete Tetris mini-game;
`cosmos` has a complete match-3 mini-game. Other results are intentionally
marked as “under development” by `READY_VIBES` in `js/app.js`; do not imply
that their games are implemented.

## Repository map

```text
index.html                  Static markup for every screen and shared menu
css/style.css               Design tokens, responsive layout, themes, effects
js/app.js                   Screens, quiz flow, scoring integration, sharing,
                            Night Tetris, and audio
js/motion.js                GSAP feature detection, reduced-motion policy,
                            timeline helpers
js/games/match3.js          Cosmos match-3 board, scoring, input, and cleanup
js/intro.js                 First-visit cinematic intro and skip behavior
js/moon3d.js                WebGL home moon: rotating real-texture sphere on
                            pure black (graceful fallback to js/sky.js)
js/sky.js                   2D moon fallback; no starfield or particle loop
js/i18n/index.js            Russian/English string catalog and DOM translation
js/data/questions.js        Question text, options, and vibe weights
js/data/scoring.js          Score calculation, ranking, adaptive next question
js/data/themes.js           Atmosphere metadata, quotes, and share-slug mapping
js/vendor/                  Locally vendored GSAP, Howler, and canvas-confetti
                            plus their license notices
img/                        Favicons, touch icon, and the moon map/disc textures
fonts/                      Local Belepotan WOFF2 fonts and legacy fallbacks
audio/ui/                   Button and result-transition sounds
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
| `survey` | `#survey-screen` | Adaptive questionnaire and progress |
| `creation` | `#creation-screen` | Constellation transition |
| `vibe` | `#vibe-screen` | Result, description, optional game |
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
- `shareVibeKey`: the key currently rendered on the share screen.
- `quoteList`: quotes for the active mini-game, if present.

`surveyLocked` prevents double submissions while an answer transition is in
progress. Timers, audio, Tetris listeners, and the match-3 animation loop are
explicitly cleaned up when leaving their screens.

### Main flow functions

- `resetSurvey()` clears the in-memory quiz state and opens the first question.
- `handleAnswersClick()` validates the clicked option and forwards it to
  `applyAnswer()`.
- `applyAnswer()` records a history snapshot, stores the choice, selects the
  next question, and finishes the quiz after the last answer.
- `determineVibe()` calls `rankVibes()` and starts the creation sequence.
- `renderVibe()` applies the theme palette, description, development status,
  and game setup.
- `handleHashRoute()` handles `#/share/<slug>` and `#home`.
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
- the description in the HTML metadata and this README.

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

Each theme has a `title`, `description`, and `palette` class. The Night and
Cosmos themes also have a `quotes` array. Share slugs must remain unique and
URL-safe because the route parser accepts lowercase letters, digits, and
hyphens:

```text
#/share/<share-slug>
```

When adding or renaming an atmosphere, update all of the following together:

1. `vibeThemes` and the share-slug maps in `js/data/themes.js`;
2. answer weights in `js/data/questions.js`;
3. English translations in `js/i18n/index.js`;
4. palette styles in `css/style.css`;
5. `READY_VIBES` and game behavior in `js/app.js`, if the game is implemented;
6. any tests or documentation that enumerate atmosphere IDs.

`READY_VIBES` in `js/app.js` currently contains `night` and `cosmos`. A theme
having a palette and description does not mean that its mini-game is complete.

## Localization

Russian is the source language; English is the second locale. The translation
catalog in `js/i18n/index.js` is keyed by the **exact Russian UI string**.

The i18n module:

- stores the selected locale in `localStorage` under `vibefinder:lang`;
- updates `<html lang>`;
- translates text nodes and selected attributes (`aria-label`,
  `aria-description`, `placeholder`, `title`, and `alt`);
- observes newly inserted or changed DOM nodes with a `MutationObserver`;
- ignores elements marked with `data-no-i18n`.

When adding dynamic user-facing text, write the Russian source string into the
DOM and add its exact key/value to `translationCatalog`. Do not write the
English translation directly from application code; that breaks switching
back to Russian. Keep button labels, question text, aria labels, errors, and
share feedback translated as well.

## Motion, canvas, and audio

### Reduced-motion controls

The site honors `prefers-reduced-motion` and supports URL overrides:

- `?motion=off`: disable/reduce motion and clear a stored forced-motion value.
- `?motion=on` or `?motion=force`: force motion on and remember that choice.

The small inline script near the top of `index.html` sets this before the
application starts to avoid an initial animation flash. `reducedMotionPref()`
in `js/app.js`, `prefersReducedMotion()` in `js/motion.js` and `js/intro.js`,
and `prefersReduce()` in `js/sky.js` all honor the same override. CSS also
applies a hard `0.01ms` animation/transition cap for explicit motion-off and
OS reduced-motion users; canvas loops perform their own runtime checks.

The cinematic intro can be forced with `?intro=full`, `?intro=short`, or
`?intro=none`. Otherwise it is full on the first visit and short on later home
visits. It is skipped for share routes and for reduced-motion users unless an
intro mode is explicitly requested. The visit marker is
`vibefinder:entrance:v1`.

### Home moon (WebGL)

`js/moon3d.js` owns the home screen's background on `#home-cosmos`. The art
direction is deliberately sparse: **pure black + one moon**, no stars.

- a real lunar albedo map (`img/moon/moon-map.webp`) wrapped around a sphere,
  tinted through the Vibe Finder crimson ramp and lit with subtle crater relief;
- a slow rotation (about one turn every six minutes) so the moon is alive without
  pulling attention away from the hero;
- pointer and wheel parallax only; the canvas is opaque black and nothing else
  is drawn on it;
- a reduced-motion static frame, capped DPR, and pause on hidden tabs;
- a `webglcontextlost` fallback to the 2D moon.

Wheel dolly is deliberately gentle (`0.00022` per delta unit, about 1.15 world
units of camera travel at full deflection). Keep it quiet: the moon is the focus.

If WebGL is unavailable, `js/sky.js` draws the pre-rendered crimson moon disc on
a black canvas. The 2D layer is also mounted on survey and creation, but shows
only black there.

### 2D moon fallback

`js/sky.js` keeps the pre-rendered moon disc and pointer/wheel parallax. It:

- caps device pixel ratio at 2;
- throttles resize work through `requestAnimationFrame`;
- stops rendering when the document is hidden or the active screen does not
  need the sky;
- draws one static frame for reduced-motion users;
- does not seed stars or particles.

Call `setSkyActive()` when changing screen behavior; do not leave a continuous
animation running behind the result screen.

### GSAP-managed motion

`js/motion.js` runs before the intro and exposes a single `motion` state. When
GSAP is present and motion is allowed, it adds `html.motion-gsap`, sets shared
GSAP defaults, disables the matching CSS keyframe orchestrations, and leaves
simple hover/focus transitions, ambient CSS loops, and canvas simulations alone.

GSAP timelines currently own:

- the cinematic intro layer and veil fade in `js/intro.js`;
- the home hero entrance in `js/app.js`;
- the creation constellation form, hold, and dissolve;
- the result and share reveals, including game/quote start synchronization;
- the survey question leave/enter sequence;
- the home <-> survey swipe;
- menu entry polish and match-3 HUD/celebration feedback.

CSS remains the right layer for hover, focus, press, progress, and ambient
gradient effects. `js/moon3d.js` owns the home screen's 3D moon and
pointer/wheel parallax; `js/sky.js` is the 2D moon fallback. The Night Tetris and
Cosmos match-3 keep their own optimized loops.

If GSAP is unavailable, or motion is reduced, the class is not added and the
CSS fallback/reduced-motion rules run instead. Do not make markup depend on an
inline style being present after a timeline is killed; always restore a visible
final state.

### Intro and result transition

`js/intro.js` controls the cinematic veil and removes its event listeners and
timers when finished, skipped, or when the page is hidden. The constellation
is built by `buildConstellation()` in `js/app.js`; GSAP animates its stars and
SVG lines, with CSS keyframes as the non-GSAP fallback. `startVibeCreation()`
sequences the form, hold, dissolve, audio fade, and result reveal. Keep every
stage cancellable through `cancelVibeCreation()`.

Result and share reveals use GSAP's `autoAlpha`, so hidden controls are also
removed from the tab order until they become visible. A `visibilitychange`
handler completes an in-flight reveal when the tab returns.

### Audio

Audio files live under `audio/ui/` and are played through Howler.js. The click
sound is preloaded; the larger transition sound is loaded on the first user
gesture with `primeAudioUnlock()`. Howler's Web Audio gain fades are used for
the creation transition, which also works on iOS where media-element `volume`
is limited. Playback failures are non-fatal; the app remains usable without
audio.

### Library choices

The runtime set is deliberately small because the app is a static, mobile-first
site:

| Candidate | Decision | Reason |
| --- | --- | --- |
| GSAP | **Used** | One cancellable timeline replaces duplicated CSS/JS delay chains for intro, creation, result, share, survey, and swipe. |
| Howler.js | **Used** | Web Audio gain fades and unlock handling are more reliable than `HTMLAudioElement.volume`, especially on iOS. |
| canvas-confetti | **Used** | Small, optional celebration for match-3 combos; gated by reduced motion and viewport size. |
| Phaser / PixiJS | **Not used** | The games are small grids. A game engine adds hundreds of KB for little benefit and would replace working, optimized canvas loops. |
| Three.js / tsParticles | **Not used** | The home scene is a small hand-written WebGL moon (`js/moon3d.js`): one sphere, one texture, no star particles. A framework bundle would add hundreds of KB for the same result; `js/sky.js` remains the zero-WebGL fallback. |
| Lenis / ScrollTrigger | **Not used** | The app uses nested per-screen scroll containers and has no scroll-driven animation. Native scrolling is more predictable and keeps touch behavior intact. |
| Flip | **Not used** | The only screen transition is a two-panel translate; core GSAP is enough. |
| i18next | **Not used** | The exact-Russian-string catalog and DOM observer are smaller and already cover dynamic content. |

Vendored license notices live in `js/vendor/LICENSES.md`.

## Mini-games

### Night: Tetris

The Night theme uses a small Tetris implementation inside `js/app.js`:

- 10 columns by 20 rows;
- seven tetromino shapes;
- timeout-based gravity (`TETRIS_GRAVITY_MS`) rather than a permanent
  animation-frame loop;
- canvas repaint only when the board changes;
- line clearing, collision checks, game-over, and restart;
- keyboard controls: `A`/`D` move, `S` drops one row, `W` rotates;
- touch: horizontal swipes move, a tap rotates, and a downward swipe drops;
- Night quotes rotate on a timer.

The Night game starts after the result entrance animation. Its delay is shorter
for reduced-motion users. Do not start gravity while the creation screen is
still active.

### Cosmos: match-3

The Cosmos theme uses the standalone module `js/games/match3.js`:

- 8×8 board and six minimal glyph tiles;
- starting board has no matches and at least one available move;
- swap adjacent tiles with click/tap, swipe, or arrow keys plus Enter/Space;
- invalid swaps animate back without changing the score;
- horizontal/vertical runs of three or more clear, fall, and refill;
- cascades raise a combo multiplier; score and best score are tracked;
- endless mode with a restart button; the board reshuffles when no moves remain;
- best score is stored under `vibefinder:match3:best` when storage is available.

`match3Game.stop()` cancels its animation frame, handlers, timers, and transient
state. `stopVibeGame()` calls it when leaving the result screen or changing
themes. The Cosmos game and its quotes join the result reveal earlier than the
Night game (`1700ms`, or `320ms` for reduced motion) so they appear alongside
the rest of the result content.

`stopVibeGame()` must also clear gravity and quote timers and remove all
keyboard, touch, and restart handlers for the Night game.

## Accessibility and responsive behavior

Existing accessibility behavior includes:

- native buttons and links for interactive controls;
- keyboard focus styles and Escape handling for menus;
- ARIA labels, `aria-expanded`, `aria-pressed`, and a quiz progress bar;
- live regions for inserted answers and share feedback;
- focusable, labelled Tetris and match-3 canvases;
- a polite live region for match-3 combo and reshuffle announcements;
- reduced-motion and forced-colors styles;
- touch targets and layouts adjusted at mobile breakpoints.

Preserve these behaviors when changing the UI. Do not rely on color alone to
indicate selection, and do not add motion that ignores the reduced-motion
controls.

## Deployment and cache busting

The app is deployed as static files from the repository root using Vercel.
`vercel.json` sets security headers and cache policies:

- HTML is revalidated rather than cached indefinitely.
- CSS and JS use short-lived caching with revalidation.
- Fonts and audio use long-lived immutable caching.
- Images use short-lived caching with stale-while-revalidate.

The source currently uses manual `?v=...` cache-busting query strings in
`index.html`, vendor script tags, module imports, audio URLs, fonts, and images.
When editing an asset, vendor file, or module import, review and increment the
relevant version string. Do not remove this scheme unless deployment caching is
changed and verified. Vendored libraries are listed with their licenses in
`js/vendor/LICENSES.md`.

## Guidelines for AI coding agents

Before editing, inspect the relevant HTML, CSS, JS data, and existing
accessibility/reduced-motion behavior. This is a small hand-built static app,
not a React application.

- Keep changes focused and consistent with the existing dark, minimal visual
  identity and crimson accent.
- Do not add a framework, build system, CDN script, analytics, backend, or
  generative-AI feature without explicit approval. The three vendored
  libraries (GSAP, Howler, canvas-confetti) are the approved runtime set; add
  another library only when it clearly replaces more code than it costs.
- Preserve the adaptive quiz and scoring semantics unless the task explicitly
  asks to change them.
- Keep `vibeWeights` keys aligned with `vibeThemes` IDs.
- Update exact i18n entries whenever user-visible Russian strings change.
- Keep event listeners, timers, audio, and canvas loops scoped to their screen
  and clean them up when leaving it.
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

1. Add its theme object and unique share slug in `js/data/themes.js`.
2. Add weights for it in `js/data/questions.js`.
3. Add translations for its title/description in `js/i18n/index.js`.
4. Add its background and result/share palette styles in `css/style.css`.
5. Implement its mini-game before adding it to `READY_VIBES`; otherwise keep
   the development notice.
6. Verify both the direct share route and the normal quiz result.

**Change a route or share card**

Keep `vibeShareSlugs`, `vibeKeysByShareSlug`, `sharePageUrl()`, and
`handleHashRoute()` in sync. Test a direct URL such as
`/#/share/night-walk`, a valid slug, and an unknown slug.

**Change an animation**

1. Decide whether it is orchestration (timeline) or a simple hover/focus
   effect. Keep simple effects in CSS; use `motionState.gsap` for orchestration.
2. Add a matching `html.motion-gsap` CSS override so the old keyframes cannot
   fight the timeline.
3. Preserve the CSS/reduced-motion fallback and make the final visible state
   reachable if a timeline is cancelled.
4. Kill timelines and tweens on screen exit; never leave focusable content
   invisible.
5. Bump the relevant `?v=` strings in `index.html` and module imports.

## Manual smoke-test checklist

1. Serve the site over HTTP and load the home screen with no console errors.
2. Start the quiz, answer all 10 questions, go back once, change an answer,
   then complete it.
3. Confirm progress, result selection, result description, palette, and
   development notice behave correctly.
4. Switch to English, navigate through dynamically rendered questions, then
   switch back to Russian.
5. Open the result menu, return home, and share the result. Verify that the
   hash route loads directly and an invalid slug shows the unknown-vibe state.
6. For Night, verify keyboard controls, touch controls, line clears, game over,
   restart, quote rotation, and cleanup after leaving the result.
7. For Cosmos, verify click/tap and swipe swaps, keyboard selection and swaps,
   invalid-swap rollback, cascades, combo score, restart, best score, no-move
   reshuffle, quote rotation, and cleanup after leaving the result.
8. Check `?motion=off`, `?motion=on`, `?intro=full`, `?intro=short`, and
   `?intro=none`.
9. Check a narrow mobile viewport, keyboard focus visibility, and the
   prefers-reduced-motion setting.
10. Confirm the development notice is hidden for Night and Cosmos and still
    shown for the other atmospheres.
11. Temporarily block `js/vendor/gsap.min.js` and confirm the CSS fallback remains
    usable (intro hidden, result/share content visible, no stuck invisible
    controls). Confirm Howler/confetti failures do not break the game.
