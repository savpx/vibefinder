# VIBE FINDER

**Ten questions. Fourteen atmospheres. One pink dot on a star map.**

[vibefinder.tech](https://vibefinder.tech)

![Vibe Finder home screen: a pixel starfield rushing past, the words FIND YOUR OWN ATMOSPHERE in pixel type, and a pink SEARCH button](img/screenshots/home.png)

Vibe Finder is a mood quiz that ends on a map instead of a card. You answer ten
short questions about how you feel right now; the site tells you which of
fourteen atmospheres you're in and puts a pink marker on a sky map of all of
them. The closest star names your vibe. When other atmospheres score close, the
result names them too — *a trace of Zen*, *a hint of Melancholic* — because
nobody is exactly one thing.

One minute, no sign-up, no "unlock your full result" nonsense.

*Screenshots show the English UI; the site opens in Russian and switches from
the profile menu.*

## What's actually going on

- **The questions pick themselves.** Every answer narrows the field, and the
  next question is chosen to separate the atmospheres still in the running. Go
  back, change an answer, the quiz re-plans from there.
- **The result is a place.** Your answers become weights, the weights become a
  score per atmosphere, and the score becomes a position between the stars.
  Same answers, same dot. Different mood, different sky.
- **It remembers where you were.** One point per local day, up to ninety, drawn
  as a dotted trail under the map. It lives in your browser; there is no account
  and nothing to sync. The last result also survives a reload on its own
  `#/vibe` link, so closing the tab does not throw the sky away.
- **The share link is the whole card.** Every vibe has a permanent URL like
  `/#/share/night-walk` that opens a small share card tinted to that atmosphere.
  The result menu can hand that URL to the system share sheet in one step.

## Ten questions, then the sky

![Survey screen: a black card with a ten-square progress bar, the question "Who would you like to spend time with right now?" and four answers](img/screenshots/survey.png)

Ten questions, four answers each, a progress bar made of ten squares and a back
arrow that actually works. The starfield keeps drifting behind the card.

![Result screen: a pink marker on a star map with the labels Lost in Space, Zen and Melancholic, and the result copy on the right](img/screenshots/result.png)

Before the result appears, the map builds itself: fourteen blocks switch on,
slide to their anchors, and a pink marker is born and walks to your spot. Then
the copy lands: the vibe name, the trace and the hint, and a couple of lines
about the atmosphere.

![Share card: a dark card with the VIBE FINDER wordmark, My Vibe Today, Lost in Space, a tiny star map and a SHARE button](img/screenshots/share.png)

Every share card carries the wordmark, a 24×24 mini map with only your leader
star lit, and a link back to the home screen. The native share sheet is used
when the browser has one; otherwise the link goes to the clipboard.

<p>
  <img src="img/screenshots/result-mobile.png" width="320" alt="The same result on a phone: tag, headline, lead, map and description stacked in one column">
</p>

On a phone the result turns into one column — tag, headline, lead, map,
description — and only the leading star keeps its label on the map. The prose
still names the rest.

## The fourteen

Lost in Space · Charged Up · Neon · Secluded · Night · Melancholic · Zen ·
Chaotic · Positive · Mysterious · Inspired · Natural · Nostalgic · Cozy Vibes

Each one has its own weights in the question bank, its own fixed spot on the
map, its own share slug and its own share-card tint.

## How it's built

No React, no Vite, no `node_modules`. One HTML file, one CSS file, fourteen ES
modules, and a locally vendored GSAP that handles the timelines. The site loads
nothing from a CDN, sets no cookies and runs no analytics.

- The home screen is a 2D canvas starfield drawn at four CSS pixels per canvas
  pixel and upscaled with `image-rendering: pixelated`, so it looks like 1993
  and costs almost nothing.
- The same trick drives the sky map: fourteen fixed anchors, one marker, a
  dotted history trail. The renderer goes completely idle once the result
  settles; no rAF loop keeps burning your battery.
- Interface sounds are oscillators synthesized at runtime with the Web Audio
  API. There are no audio files and no audio library.
- Motion runs on GSAP timelines with a CSS-only fallback, and respects
  `prefers-reduced-motion`, plus `?motion=off`, `?motion=on` and `?intro=none`
  for when you're testing.
- Russian and English, switched from the profile menu or the result menu and
  remembered locally. Generated result copy is built per locale, not patched
  afterwards. Interface sounds can be muted from either menu, and the choice
  survives reloads.
- Real buttons, focus styles, live regions and a screen-reader description of
  the map. The pixel look is not an excuse for a fake UI.

```text
index.html              every screen, up front
css/style.css           eight colours, layout, themes, effects
js/app.js               screens, quiz flow, result, sharing
js/sky-map.js           map geometry, generated copy, canvas renderer
js/starfield.js         home and survey starfields
js/sfx.js               Web Audio blips
js/motion.js            GSAP setup and reduced-motion policy
js/intro.js, wipe.js   cinematics and the diagonal pixel wipe
js/data/                questions, scoring, themes, anchors, history, result
js/i18n/index.js        Russian/English catalog
```

## Run it

```sh
git clone https://github.com/savpx/vibefinder.git
cd vibefinder
python -m http.server 8000
```

Open <http://localhost:8000>. That's the whole install — no `npm install`, no
build. Serve it over HTTP: opening `index.html` straight from disk breaks ES
modules and a few browser APIs.

Production is plain static files on Vercel; `vercel.json` carries the headers
and the cache policy.

## Make it yours

A fifteenth atmosphere takes five files, and none of them are config:

1. `js/data/themes.js` — title, the genitive form used in the Russian result
   lead, description and a unique share slug.
2. `js/data/questions.js` — weights for the new vibe in as many answers as make
   sense.
3. `js/i18n/index.js` — the English translation for the new strings.
4. `js/data/skyAnchors.js` — where the star sits (`x`, `y` and which side its
   label hangs on).
5. `css/style.css` — the share-card tint under `#share-screen[data-vibe="…"]`.

Questions carry their own weights, so a new question is one object plus one
translation. The whole palette is eight custom properties at the top of the CSS,
and there is nothing else to rebuild.

## House rules

If you're sending a patch, this is the taste it has to match:

- eight colours, black first, typed with Press Start 2P for headings and a
  system mono for everything else;
- no gradients (the share-card checkerboard is the one exception), no rounded
  corners, no soft shadows, no grain or scanline overlays;
- quiet sounds, stepped motion, and nothing left running once a screen goes
  away;
- every atmosphere reads like a place, not like a horoscope.

## The rest

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — screens, state, the scoring
  math, the map renderer, motion, i18n, caching and the manual smoke test.
- [AGENTS.md](AGENTS.md) — short rules for coding agents that touch the repo.
- [Discord](https://discord.gg/kS2Mp8bjj5) — the community link from the app's
  profile menu.

## Licence

MIT — see [LICENSE](LICENSE). Press Start 2P is under the SIL Open Font
License; the bundled GSAP build keeps its own notice in
[js/vendor/LICENSES.md](js/vendor/LICENSES.md).
