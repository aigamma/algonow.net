# QA sweeps: the release gate over a built dist

`npm run qa` runs the browser and link sweeps that used to live in a session
scratchpad, against the dist that `npm run build` just produced. It needs
Node 22 (global fetch and WebSocket), Python 3.11+ (stdlib only), and a Chrome
binary (the `CHROME` environment variable, or the usual install paths). No new
npm dependencies.

```
npm run qa                       # links, prose, sweep, phone: the default gate
npm run qa:quick                 # the same stages over a sample of pages
npm run qa -- clip               # the lesson figures' canvas text audit (slow)
npm run qa -- motion             # the classic figures' pixels: paint, move, replay (slow)
npm run qa -- --base http://localhost:4173 sweep phone   # against a running server
```

Without `--base`, the runner starts `vite preview` on port 4199 and stops it
afterwards. Chrome runs with a throwaway profile in the OS temp directory and
no extensions. `--base https://algonow.net` sweeps the live site. Outputs land in
`build/qa/` (gitignored): `sweep-1200.jsonl`, `sweep-390.jsonl`, the page
lists, `external-links.txt`, `clip-lessons.txt`, and `summary.txt`. Exit code 1
when any stage fails; 2 when dist is missing.

## Stages

| Stage | Tool | Fails when |
| --- | --- | --- |
| `links` | `crawl-dist.py` | any href, src, or modulepreload in any built page does not resolve to a file in dist (a page's `<base href>` is honoured). External targets are written out, never fetched. |
| `prose` | `scan-prose.py` | an em or en dash or the forbidden word appears in a lesson page, any narration, the registry, or a lesson's Python; a doubled word; "a" before a vowel sound or "an" before a consonant; a double space inside a narration string; a lesson page link to a missing page; a registry `listenMinutes` more than a minute and a half from the Aoede track's length. The reviewed spoken forms ("plus plus", "first first", "a exclusive"...) are skipped by exact phrase. |
| `sweep` | `cdp-shot.mjs sweep` at 1200 px | a page fails to load; no h1 (the app did not mount); an empty `#root`; a browser-speech listen button anywhere; a content page (lesson or legacy puzzle) without the preserved "voices" disclosure; an in-page anchor with no target; any console error, warning, or uncaught exception. |
| `phone` | the same at 390 px | all of the above, plus any horizontal page overflow (the offending elements are named). |
| `clip` | `cdp-shot.mjs clip` | a lesson figure draws text past the edge of its drawing or two visible texts over each other (a fifth of the smaller one's box or more), at the start of any step or in the finished picture. Bounds are taken in device pixels through the canvas transform. Opt in: about a minute per figure. |
| `motion` | `motion-sweep.mjs`, three passes over every classic page | at 1200 px: no figure canvas, a blank canvas, a picture that changed fewer than three times in eight seconds, a restart button that does not set it moving again, or any console error; under reduced motion: a picture that changed after its first paint, or a motion level other than still; at 390 px: a blank or motionless canvas (a figure below the fold is scrolled into view first, since figures pause off screen). Reads the real canvas pixels ten times a second from document start. Opt in: about ten minutes. |

`CLIP_WIDTH_SCALE=1.1` widens every text before the `clip` stage judges it. The
lesson figures name `ui-monospace` first, which is about 0.6 em a character on
Apple devices where Consolas here is 0.55 em, so 1.1 asks whether a figure
would still fit on a phone. The same factor widens what the figure itself
measures (`measureText`), as a wider face would: a figure that lays text out
by measuring it, a word after a word or a colored sign inside a line, draws
what follows further along, so a measured line is judged at its full widened
length and a neighbor that was placed by measure is not reported as run over.

### Lesson figures: how much they move

`node scripts/qa/lesson-motion.mjs [slug ...] [--json]` records every drawing
call of a lesson figure ten times a second, through `lesson-figure.mjs`, and
counts the time in which shapes move or grow: between two frames a shape has
moved when it is gone from its place and a shape of the same kind and colour
stands somewhere else, and a text has moved when the same words stand
somewhere else. A shape that appears or fades in is a reveal, not motion.
`tests/lesson-figure-motion.test.mjs` holds every figure to the floor (six
seconds of motion, in at least three of every five steps), except those still
on its list of figures not yet animated, a list that only shrinks.

### Lesson figures, every frame, without a browser

`node scripts/qa/lesson-text-frames.mjs [slug ...] [--overlaps]` draws every
tenth of a second of every lesson figure into a recording context and judges
each text at 0.6 em a character: a text past an edge of the drawing, or two
texts left on top of each other (for 1.5 seconds or more, or on a frame a
reader rests on: the start of a step or the finished picture). It takes under
a second for all of them, and it sees the frames between steps, which the
browser audit does not: a label that follows a moving line can run off the
figure halfway through a step. `tests/lesson-figure-text.test.mjs` runs it in
`npm test`, and `integrate_lesson.sh` runs it on the lesson being integrated.
It loads each figure through `lesson-figure.mjs`, which bundles the figure
component that a lesson's `content.jsx` imports, stubs React and the shared
player, and captures the size, timeline, `sceneAt`, and `drawScene` the
component hands the player, or its `instances` (every input a figure
replays, its own first), each of which is audited like a figure of its own.
Every lesson is audited that way, whatever its
component does to get there (one fixture or two, a wrapper around
`drawScene`, a timeline built another way), and each frame is drawn as the
player draws it: `drawScene(ctx, sceneAt(seconds))`.

Page list: the home, `/legacy/`, `/atlas/`, `/404.html`, every published
lesson, every legacy puzzle, and three pages of each atlas kind (algorithm,
problem, category, topic). The atlas is thousands of static pages from one
template, so the sample stands for it and the link crawl covers the rest.
`--quick` keeps five legacy pages and one page per atlas kind.

## The capture tool on its own

`cdp-shot.mjs` drives one headless Chrome over the DevTools protocol (the
driver is `cdp.mjs`). Figure captures:

```
node scripts/qa/cdp-shot.mjs shot http://localhost:4173 build/qa/shots 1200 mmr-diversify-results@0,8,16
node scripts/qa/cdp-shot.mjs shot http://localhost:4173 build/qa/shots 390 grounding-check-by-sentence-overlap@step:4
node scripts/qa/cdp-shot.mjs shot http://localhost:4173 build/qa/shots 1200 /astar-manhattan/@full
node scripts/qa/cdp-shot.mjs eval http://localhost:4173 /scenarios/retry-with-backoff/ "document.title"
```

A slug names a lesson; a leading slash names any site path. `@t` pauses the
figure at second t through `?viz-t=`; `step:N` presses Next step N-1 times;
a path such as `/scenarios/<slug>/#viz-i=2@8` shows a figure's second input
at second 8;
`sel:<css>[:n[:waitms]]` captures the nth matching element; `full` captures
the whole page. `REDUCED_MOTION=1` emulates prefers-reduced-motion for the
load. A `@file` argument reads one path per line.

`motion-sweep.mjs` runs on its own too (`node scripts/qa/motion-sweep.mjs
<base> <out.jsonl> [--seconds N] [--width N] [--workers N] [--reduced]
[--no-restart] <path|@file> ...`), one JSON line per page with the time of
the first and last pixel change. `shot-at.mjs <base> <outDir> <level>
<path>@<ms>[,<ms>]` captures a classic figure at chosen moments under a
chosen motion level; `standard` reaches a second act in seconds where calm
rests two minutes, and `PRESS=n` presses the figure's restart control n
times first.

## Notes that keep mattering

- Under Git Bash a leading-slash argument becomes a Windows path; run the
  node tools with `MSYS_NO_PATHCONV=1`.
- The live site forbids framing and a figure's `#visual` anchor does not
  scroll on a fresh load, which is why captures go through CDP (scroll into
  view, clip) rather than a plain headless screenshot.
- A full-page capture of the atlas index fails with "Page is too large";
  capture its viewport (`@0`) instead.
- A live probe for narration must read the `narration-<slug>-<hash>.js`
  manifest chunk, not the page chunk.
- The sweep's "voices" fact is the preserved player's disclosure text; the
  home, the indexes, and the atlas have no player by design and are not
  content pages for that rule.
