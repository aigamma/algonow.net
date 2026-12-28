# Lesson sources: how each engineering lesson was built and checked

One folder for each lesson authored in the December 2026 run (156 lessons),
named by its slug. Each lesson was authored in a scratch copy of the
repository and integrated as two commits; these are the files from that
scratch copy that are not themselves part of the lesson. Until 2026-12-28
they lived only in a git-ignored folder on one machine.

| File | What it is |
|---|---|
| `mut-*.json` | The lesson's mutation list: each entry changes one text in one lesson file (`file`, `old`, `new`, `what`), and the lesson's Python tests must fail on every change. |
| `viz_errors*.py` | The figure's error list: `ERRORS = [(old, new, what), ...]`, each a change of the figure model that the figure test must notice. |
| `practice*.py` | Wrote the starter, the practice answer and `__init__.py` from one source, so that the two practice files differ only inside the marked region. |
| `make_fixtures.py` | Wrote the fixtures from the lesson files (expected outputs, the trace, the checks). |
| `make_scenario.py` | Wrote `scenario.json`, and asserted that every check it cites is a real test. |
| `make_mutations.py` | Wrote the mutation list. |
| `record*.py` | Wrote the registry record. |
| `explore*.py`, `measure*.py`, `simulate*.py` | The measurements behind the numbers on the page, before they were pinned in `test_measurements.py`. |
| `trace_check.mjs` | Compared the figure's trace with the Python fixture while the figure was being written. |

## Rerunning a check

The two lists are the reusable part. From the repository root:

```bash
# every change in the list must be caught; the lesson files are restored byte for byte afterwards
python -u scripts/unit-tooling/mutation_check.py <slug> scripts/unit-tooling/lesson-sources/<slug>/mut-<name>.json --timeout 120

# every deliberate error in the figure model must fail the figure test; the model is restored afterwards
python scripts/unit-tooling/authoring/precheck_errors.py scripts/unit-tooling/lesson-sources/<slug>/viz_errors<N>.py scenarios/<slug>/visuals/<name>Model.js
python scripts/unit-tooling/authoring/viz_errors.py . <slug> <name>Model.js scripts/unit-tooling/lesson-sources/<slug>/viz_errors<N>.py
```

Both tools rewrite lesson files while they run: run one at a time, with
nothing else editing that lesson. A list whose `old` text no longer occurs in
the lesson is refused before anything is changed; when a lesson is edited,
its lists may need the same edit. Checked on 2026-12-28: every change of all
160 mutation lists (9,727 changes) and of all 77 figure-error lists applies
to the files as they stand, after two changes were dropped from
`expand-retrieved-chunks-to-parent-sections/mut-parent-retrieval.json`. They
targeted the practice file before it was rewritten, and that lesson's second
list covers the new one.

## The generators are records

`practice*.py`, `make_fixtures.py`, `make_scenario.py` and `record*.py` write
lesson files. Run them only in a scratch copy of the repository: in the
repository itself they would write the files as they were at authoring time,
over corrections made since (for example the fixed starter docstring of
`put-what-never-changes-at-the-front-of-the-prompt`). Several also name the
scratch folder they ran in.

Some lessons early in the run left no scratch folder, only a mutation list;
each such list was matched to its lesson by the texts it changes. The first
19 lessons of the run (from `trim-chat-history-to-token-budget` to
`accuracy-by-slice-on-a-common-mix`) have no folder at all: they were written
before the scratch copies and before `mutation_check.py` existed.

## The shared tools

`../authoring/` holds the checks that every lesson went through before it
was integrated: `narr_scan.py` (a narration written for the ear: ASCII, no
digits, no symbols, no single letters as names, no hyphens),
`lesson_static_checks.py` (ASCII, line endings, lines of at most 100
characters and no classes, regular expressions, comprehensions or lambda in
the lesson files), `scan_scratch.py` (the repository's prose scan over
scratch lessons), `viz_errors.py` and `precheck_errors.py` (above),
`verify_drafts.py` (every draft's Python suite, one after another),
`vizedit.py` (exact, exactly-once text replacement) and `collect_sources.py`
(which built this folder).

`../batch/` holds the drivers that ran the lessons in series:
`integrate_scratch.sh` and `integrate_many.sh` (scratch lesson to two
commits, every gate rerun in the repository), `ship_one.sh` and
`ship_many.sh` (draft to published, through `ship_lesson.sh`),
`catalog_budget.mjs` and `measure_live_budget.py` (what Home's two size
budgets would be with more lessons live), and `mp3_minutes.py` (a track's
length from its MP3 frames). They hold the paths of the machine they ran
on, and they push when twenty commits are waiting.
