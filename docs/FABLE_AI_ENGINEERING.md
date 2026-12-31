# Authoring Python AI engineering scenarios

Effective October 17, 2026. All new learning puzzles are practical AI
architecture or engineering scenarios implemented in Python. The existing 205
algorithm lessons remain a legacy reference collection, including the lessons
that happen to cover machine learning. Existing unregistered algorithm work is
legacy material, not the new scenario backlog.

On December 13, 2026, Eric opened lesson authorship to all contributors.
The filename is retained for existing links. Work sequentially in the main
thread. Record the actual authoring model in the draft registry and in the
Authoring-Model commit trailer. Preserve the provenance of earlier lessons.
All contributors follow the same requirements for Python, explanations,
visuals, validation, narration and publication.

## What belongs here

Use a concrete engineering request involving an AI system: retrieval and RAG,
data pipelines, fine-tuning, distillation, evaluation, or serving and
architecture. The learner should need to frame a problem, inspect evidence,
write or repair Python, validate behavior, and explain a decision. An isolated
algorithm problem with an AI-themed title is not sufficient. A track label does
not prove relevance. The author must review the actual request and work.

Lead with a self-contained Python exercise with real inputs, outputs, failure
cases, and independently checked expectations. Keep the full project package
as optional supporting material. Use deterministic fixtures and
explicit seeds. A fixture standing in for a provider response must be described
as a fixture. Separate measured results from predictions. Optional expensive
training or provider calls need their own clear prerequisites and authorization;
the required validation path must run without credentials or paid requests.

Do not invent algorithm/heuristic pairs to fit the old registry. New routes are
`/scenarios/<slug>/`, and new records belong in `src/data/engineering.js`.

## Teaching master prompt

You are teaching an expert systems engineer who is a novice at writing Python
syntax independently. The learner understands architecture, constraints, and
tradeoffs. He needs to connect that understanding to Python he can read, run,
modify, remember, and eventually write under proctored exam conditions.

Create a worked Python lesson for one useful AI engineering action. Teach a
reusable pattern, such as packing text blocks, validating training examples,
deduplicating records, or computing an evaluation measure. A broad initiative
such as building RAG or setting up fine-tuning is context for several lessons,
not the scope of one lesson. Name the specific action and Python concepts
being practiced before you author anything else.

Write for this learner:

- Lead with the complete working solution. The learner may study it before
  attempting anything. Show all the code together, visible by default, with
  copy and download controls. A single collapsible container is acceptable;
  never hide the answer behind several files, quizzes, or required attempts.
- Use one short function when practical, ordinary variables, lists, strings,
  dictionaries, loops, and conditionals. Use explicit, readable steps. Avoid
  classes, decorators, regular expressions, clever comprehensions, frameworks,
  and abstractions unless one is the concept being taught. Explain every
  unfamiliar Python construct the lesson actually uses.
- Put a tiny realistic input directly in the same file. Usually three to five
  short records are enough. Show the exact expected output and run the code to
  verify it. No external fixtures, environment variables, installation,
  credentials, network access, or repository navigation in the learning path.
- Keep the file short enough to study as one example. Do not move an entire
  project into a single large script. Keep the sample and assertions compact;
  comprehensive regression tests belong in the repository, off the lesson page.
- Explain both the Python and the engineering decision. For example, describe
  what a list starts with, what each loop iteration processes, when a value is
  appended, and why that branch protects the system's constraint. Trace a small
  example through the changing variables. Do not merely paraphrase the code.
- State the input assumptions and the important failure policy. Keep the policy
  simple and honest. Rejecting an oversized unit can be the right lesson; do not
  add a parser and fallback framework just to cover every production situation.
- After the worked example, offer one small variation that changes one behavior.
  Supply an optional self-contained starter for that variation. Include a hint,
  the expected result, and an answer that is easy to reveal. No directory maze.
- Finish by naming the reusable pattern and where it helps in AI engineering.
  Identify limits without turning the lesson into a production system design.

Use this order: short engineering context; tiny input and expected output;
complete runnable solution; Python walkthrough and a concrete execution trace;
one optional practice variation; the reusable pattern and its limits.
Any visual must clarify this exact small example, with matching values and
labels. Large-corpus charts do not belong in the primary worked lesson.

Do not show a Working files section, module inventory, fixture listing, test
source, or setup tour. Authoring and verification may use multiple files behind
the scenes. The learner should not need to see them. An optional advanced
download at the end is sufficient when that material is worth retaining.

Before delivering, check: Can this learner understand the input immediately,
read the full solution in one place, run it alone, follow its Python syntax,
and make one small change without opening another file? If not, reduce the
scope. Passing repository checks does not establish teaching quality.

The author is responsible for the example, code, checks, explanation,
visual and narration. Do not invent a measured learning gain or guarantee
exam results.

## Delivery mechanics for worked lessons

Render every Python snippet, including the revealed practice answer, with
`src/components/CodeBlock.jsx`. It provides mobile wrapping, source-line
numbers that distinguish continuations, and a copy of the original source.
Keep raw `<pre>` blocks for expected output, not Python solutions.

Mark the two primary records in `content.files` with literal `primary: true`,
one with role `starter` and one with role `reference`. Their sources are still
imported using `?raw` from the actual Python files, including when those files
live under `python/src/<package>/` for compatibility with the full suite.
Every primary script must also work after copying that file alone elsewhere.
Other file roles and the existing package/fixture/test contract are preserved.
The shared page renders the visual first (a slow animation of the
example's process when the lesson has one, otherwise the checked diagram),
directly under the row of section buttons and together with its step caption
and its figure caption, so that a reader sees the lesson run before reading
it and can decide from the animation whether to explore the problem (owner
direction, December 31, 2026). No section button leads to it. Then come the
brief, the complete solution, and the optional practice file after the
alternatives. A figure caption or a brief that places the figure on the page
says so truthfully: the figure stands above the brief and the code. Supporting files remain in the repository and advanced download;
their paths and source are not rendered as a lesson-page inventory. So on a
worked lesson every record but the two primary ones leaves `source` out (unless
the page uses that text elsewhere, as the practice answer and the expected
output usually are): a file the page never shows then does not ride in the
page chunk, and the checker requires instead that the declared file exists.
An animation must replay the real process on the lesson's own input: run the
same loop in the browser on a fixture shared with the Python files and compare
its trace with a fixture the Python tests derive from the solution. Pace it
for reading, not for watching: movements under a second, about three seconds
per decision in all, a whole run about half a minute. A brisk pace suits dense,
varied steps; what grates is speed applied to repetition. The owner found a
two-minute run tedious by its sixth step and finds fast, repetitive motion
cheap. Let the site's motion preference stretch or
stop it and set the rest between repeats.
A figure may also replay further inputs (`instances` on `LessonTimelineViz`,
the lesson's own input first): the run after each rest plays the next input,
so a reader who stays on the page sees the method work on something new every
two minutes (owner request, December 29, 2026). Every further input is real:
the same model run on another fixture, one the lesson's Python checks the same
way as the first, never numbers edited into a picture. Each meets the audits
the first meets (`scripts/qa/lesson-figure.mjs` hands every input to them):
the motion floor, no clipped or covered text, and a run of twenty to sixty
seconds. The page text and the narration describe the first input; the
counter under the figure names the input on show, Restart replays it, and
Next input moves on.
Existing unmarked scenarios retain their previous presentation.

Validation must copy each primary script to its own temporary directory with
PYTHONPATH unset and run it there. Verify the reference succeeds, and verify
the starter reports the documented intentional failure without using another
file. The default expected starter exit code is 1 for an unfinished exercise;
set `python.starterExitCode: 0` in `scenario.json` only when the authored
starter intentionally reports its unfinished state without a failing exit.
Keep the optional full-project regression suite passing too. Builds generate
`/downloads/<slug>-project.zip` from the checked Python package; the shared
page may expose this answer-containing archive as an optional advanced download.

## Registry and discovery

`ENGINEERING_TRACKS` exposes six `{ id, title, description }` records:
`rag`, `data-pipelines`, `fine-tuning`, `distillation`, `evaluation`, `serving`.
`SCENARIOS` contains authored metadata, including drafts. `LIVE_SCENARIOS`
contains only published records and derives `href`, `html`, and `vite`.
Home, build entries, and discovery consume this published projection.

In the built site the registry reaches the browser in two forms
(`scripts/published-scenarios.mjs`). Home downloads its catalog: the published
records without `summary` and `pageTitle`, the first 24 of them in the
homepage and its catalog chunk, and the records of each practice area in a
chunk of their own that loads when a reader picks the area, searches, or asks
for every card (`src/data/catalog.js`, `src/data/catalog-view.js`). A scenario
page downloads no catalog: its entry gets its own complete record. The entry
files, the dev server, and the tests read the registry as it is written.

Home leads with scenario cards, not empty category panels. Each card renders
the registry title, description, first three skills, difficulty, and task duration,
alongside a small conceptual workflow for its practice area. These workflow
icons are navigation cues, not the scenario's checked teaching visual or a
claim about measured results. No extra card assets are required from contributors.
One published scenario gets a wide card; larger collections use a responsive
grid. Area filters list only populated tracks, and search appears at four
published scenarios. Drafts remain absent, with a compact empty state until
the first publication. Keep the `scenarios` and `tracks` anchors stable.

The card carried the summary until December 25, 2026. At 54 published
scenarios the registry chunk crossed its 20 KB budget in the middle of a
publication run, with the owner away, and the homepage HTML was 21.6 KB of its
24 KB. No ceiling was raised: the card took the description, and scenario
pages stopped downloading the catalog. At about 0.2 KB a scenario, the catalog
chunk and the homepage HTML both meet their limits near 110 published
scenarios. What Home does then (pages, shorter cards, or a larger budget) is
the owner's decision; see the notes beside the budgets in `scripts/check.mjs`.

On December 29, 2026, at 104 published scenarios (the catalog chunk at 19.7 KB
and the homepage at 23.4 KB, with 114 drafts waiting), the owner asked for
every open concern to be fixed, and Home stopped carrying every card. The
homepage shows the first 24 cards in registry order with the count of every
published scenario in all and in each area, and a button shows the rest.
Neither the homepage (8.1 KB) nor its catalog chunk (5.2 KB) grows with the
catalog. Each area's chunk grows by about 0.23 KB a scenario of its area, so
the six of them meet 20 KB near 500 published scenarios. `npm run check`
reads the emitted files to confirm what each carries.

Each authored registry record has these fields:

| Field | Contract |
| --- | --- |
| `slug` | Unique lowercase words separated by single hyphens; no collision with a legacy lesson or its narration identity |
| `title`, `summary` | Actual scenario title and concise engineering request: the page headline and the lead paragraph. The title is also on the Home card |
| `pageTitle` | The task's short name, at most 50 characters. The entry's document title and social title read `<pageTitle> \| algonow` |
| `description` | The search-facing summary, 60 to 155 characters: the entry's meta description and social description, and the text of the Home card. Write a separate description instead of truncating `summary` |
| `track` | One of the six track IDs |
| `language` | Exactly `python` |
| `status` | `draft` or `published` |
| `difficulty` | `foundation`, `intermediate`, or `advanced` |
| `durationMinutes` | Positive integer estimate for completing the work |
| `skills` | Nonempty list of concrete skills practiced |
| `authoringModel` | Actual authoring model, required as a nonempty single line. No default or allowlist |
| `listenMinutes` | Required when published: estimate for the complete recorded narration, separate from the task duration |
| `added` | Required when published: actual publication date in `YYYY-MM-DD` form |

`scripts/check-engineering.mjs` requires the entry HTML's `<title>` and meta
description to equal `pageTitle` plus the site name and `description`, so a
change to either is made in the registry and in `scenarios/<slug>/index.html`
together (the scaffold writes both from the registry).

Do not set published status to make an unfinished card appear on Home.
No draft counts as a completed scenario. Derived routes are not authored links
and cannot be overridden to point elsewhere.

## File layout and entry plumbing

Each scenario owns this layout, with the Python import package named in its
contract:

```text
scenarios/<slug>/
  index.html
  main.jsx
  content.jsx
  scenario.json
  visuals/                  checked SVG or canvas source
  python/
    pyproject.toml
    requirements.lock       required for third-party dependencies
    src/<package>/
      __init__.py
      starter.py
      solution.py
    tests/test_*.py
    fixtures/               actual, small reproducible input files
src/content/<slug>.narration.js
src/data/narration/<slug>.json
infra/narration/receipts/<slug>.json
```

After entering draft metadata, generate only the route plumbing:

```text
node scripts/scaffold-engineering.mjs --slug <registered-draft-slug>
```

This creates `index.html` and `main.jsx`, never overwrites existing files, and
writes no exercise, solution, fixture, or narration. The entry uses
`src/components/ScenarioPage.jsx` with `{ scenario, content, narrationPlayer }`.
The preserved player is configured with its component, manifest, and media base
URL; the actual canonical narration array is loaded together with the lazy
player component (it is needed only for the character check and the text
panel once a reader opens the player), so it does not ride in the page chunk
next to the whole Python package. The manifest check still runs statically:
the entry fails closed while required recorded audio is missing or invalid.
Validate authored content and Python independently while preparing the
complete release. The page chunk budget (20 KB gzipped, enforced by
`npm run check`) covers the prose, every `?raw` file, the visual, and
`ScenarioPage`; estimate it before paying for narration, because the
narration is hash-bound once generated and only the page can be trimmed.

## Page content

`content.jsx` must export a literal `content` object with all seven keys:

| Key | Value and purpose |
| --- | --- |
| `brief` | Short engineering context, tiny inline input, expected output, and relevant constraint |
| `starter` | One optional practice variation, a hint, expected result, and an easy-to-reveal answer |
| `files` | Internal literal source inventory for validation and downloads; never a learner-facing file list in worked lessons |
| `evidence` | Concise checks on the small example and its important failure case; comprehensive reports remain off the main lesson page |
| `solution` | Python syntax walkthrough, a concrete execution trace, and the engineering reason for the decisions |
| `visual` | React content rendering a pertinent checked diagram or animation |
| `tradeoffs` | Two or three `{ name, preferWhen, cost }` string records comparing viable alternatives |

Each file record is `{ path, description, source, language, role }`. The path
is relative to the scenario directory. Import `source` from that exact file
with `?raw`; do not maintain a copied snippet that can drift from executable
code. A worked lesson leaves `source` out of the records it does not render
(see Delivery mechanics); its two primary records, and every record of a page
that renders its files, keep theirs. Languages are `python`, `json`, `toml`, or `text`. Roles are `starter`,
`fixture`, `test`, or `reference`. Include at least one of each role. Starter,
reference, and test code must be Python under `python/`. The reference role
identifies the complete solution; the primary reference is visible by default.

React and JavaScript are delivery infrastructure, not alternative exercise
languages. Collapsible code is a reading convenience, not an assessment gate.
Solutions are available for study from the start. Do not advertise a secure interview
assessment unless the runtime actually isolates reference answers. Likewise,
a code listing or editable scratchpad is not an execution environment. Never
label prepared output as a fresh execution or display an unperformed pass.

## Machine-readable scenario contract

`scenario.json` is JSON with these required properties:

- `schemaVersion`: `1`.
- `slug`, `track`, `language`: exactly match the registry.
- `system.context` and `system.request`: nonempty strings.
- `system.inputs`, `system.outputs`, `system.constraints`, and
  `system.successCriteria`: nonempty string arrays describing the actual work.
- `python.package`: a valid lowercase Python import-package name.
- `python.dependencies`: `stdlib` or `locked`.
- `fixtures`: nonempty array of `{ path, description, sha256 }`. Paths start
  with `python/fixtures/`; hashes bind the exact fixture bytes.
- `checks`: records `{ id, kind, description, file, function }`. IDs are unique
  lowercase hyphenated names. Kinds are `correctness`, `failure`, or
  `evaluation`, with at least one of each. Each record names an actual
  `python/tests/test_*.py` file and a `test_*` function in it.
- `visuals`: one or more `{ kind, path, description, correctness, check }`
  records. Kind is `svg` or `canvas`; source lives under `visuals/`. The
  `correctness` text states what was checked, and `check` cites a declared
  executable check that supports the visual's values or relationships.

The Python package must include its import package, starter, reference
implementation, tests, and fixtures. Its `pyproject.toml` declares `[project]`,
a project name, and `requires-python = ">=3.11"` or a supported newer minor.
A standard-library package declares `dependencies = []`. Otherwise provide
`requirements.lock` with exact dependency versions and document the prepared
environment. The structural checker requires the lock file; the author must
verify that it resolves the declared dependencies. The checker never installs
packages automatically.

Tests must use `unittest` discovery and meaningful independent expectations.
Include boundary and invalid-input behavior, data leakage checks where
relevant, and evaluation that can distinguish a useful implementation from a
plausible-looking failure. Explain which expectations are exact, approximate,
or stochastic. A starter may intentionally fail; the verified reference must
pass. Do not redefine success merely to accept the reference implementation.

## Visuals and explanation

A clear static diagram is sufficient when motion adds no explanatory value.
Static SVGs need a viewBox and legible labels. Animated state must implement
the claimed process, expose accurate quantities, terminate correctly, and
respect motion and visibility preferences. Use existing diagram enlargement
and canvas support. Check actual callbacks when animation is used.

Validate the visual against the fixture or model and inspect its rendering at
narrow and wide widths. Distinguish an illustrative topology from a measured
run. Check every caption, label, unit, normalization, and comparison. No
clipping, invented measurements, or incorrect terminal state. The contract's
check reference supports this review; its presence alone does not prove that
a diagram is correct.

Alternatives must be viable ways to solve the same engineering request, with
specific conditions under which each wins and what it costs. Discuss quality,
latency, cost, failure behavior, maintainability, or deployment constraints
where they matter. A clearly unsuitable alternative can be explained as a
negative comparison without pretending it was an equally good candidate.

## Canonical narration and paid release

Export `narration` from `src/content/<slug>.narration.js` as the complete ordered
array of `{ section, text }` records. Use only `brief`, `starter`, `files`,
`evidence`, `solution`, `visual`, and `tradeoffs`; cover each section, with as
many prose records as needed. Speak the code explanation and alternatives,
not executable code, file contents, or interface chrome. Write numbers and
symbols for listening. Preserve the no-U+2014 rule.

These are storage keys, not a requirement to narrate the old page structure.
Use the worked-example teaching order. The `starter` material explains the
optional variation; `files` can briefly establish that the example includes
all its inputs and runs on its own. Never narrate a directory inventory or
project setup tour to fill that key. Explain the Python syntax in words under
`solution`, preserving the complete useful walkthrough without reading code
punctuation aloud.

The existing narration pipeline supports these section names. It retains the
internal `puzzle:<slug>` identity and existing source/manifest/receipt paths
for compatibility; this does not put the scenario in the algorithm registry
or require algorithm/heuristic fields.

Use the existing dry-run, review, generation, validation, publication, and live
verification workflow in `infra/narration/README.md` and
`docs/TTS-TELEMETRY.md`. Both Aoede and Algieba must match the same complete
canonical source hash. Keep Aoede and 1.25x as defaults, with exactly the
existing four playback rates. Missing, pending, stale, or incomplete audio is
a publication blocker and must never invoke browser speech as a fallback.

Initial generation follows the existing owner consent, reviewed exact hash,
current pricing, explicit ceiling, exclusive lock, and fail-closed outcome
rules. Regeneration after publication and ambiguous retries still follow the
existing human-review requirements. A new scenario is not an excuse to bypass
those gates. Do not synthesize audio while merely scaffolding infrastructure.

## Verification and publication sequence

1. Author one complete scenario at a time and keep its registry
   status `draft` while working.
2. Run `node scripts/check-engineering.mjs --include-drafts` for file,
   contract, raw-import, visual, and narration-section consistency.
3. Prepare the declared Python environment. Run
   `node scripts/check-engineering.mjs --include-drafts --run-python`.
   Set `PYTHON` to the intended interpreter when necessary. The command uses
   the actual package and tests with its `src` directory on `PYTHONPATH`.
   No dependency installation, provider request, or paid generation occurs.
4. Review the displayed work, alternatives, all visuals and captions, and
   the complete canonical narration. Obtain and verify the recorded release
   through the established process.
5. Set `status: 'published'`, the real `added` date, and `listenMinutes`.
   Run `node scripts/check-engineering.mjs --run-python`, `npm run build`,
   and `npm run check`. Ensure the shared page renders through the real
   entry and the published scenario is discoverable from Home and its route.
6. Check the page and both audio tracks live after the explicit deployment.
   Follow the main-thread commit/push and deployment rules in `CLAUDE.md`.

Main-thread tooling for this sequence lives in `scripts/unit-tooling/`:
`integrate_lesson.sh <slug> "<title>"` runs the per-slug check with the
Python suite, the figure's node test, `ssr_generic.mjs` (the rendered page
against the worked-lesson contract), and `measure_chunk_for.py` (a real Vite
build with a stub manifest that flips only that record), then commits and
pushes the lesson files; `ship_lesson.sh <slug> <listenMinutes> [seconds...]`
runs the credential-free narration plan, the paid generation at the exact
pending price, `ship_scenario.sh`, and `capture_viz.py` for live frames;
`verify_live.sh <slug>...` probes Home cards, titles, chunks, manifests, and
both audio objects. Never run two of these at once: they share dist/ and git.

The checker verifies declared scope and structural consistency, actual tests
when requested, current narration hashes, both tracks, and the receipt's
release inventory. It does not prove teaching quality, authorship,
all-input correctness, dependency reproducibility, or live CDN delivery.
Those require the corresponding author review, executable evidence, and
existing live publication verification. Report them separately and honestly.
