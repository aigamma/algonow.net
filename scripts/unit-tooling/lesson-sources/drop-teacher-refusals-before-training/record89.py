"""Run with the repository as the working directory."""
import json, pathlib
description = "A student learned to refuse, because the teacher's refusals were trained on as targets. A worked Python example drops them by their opening words."
record = {
  "slug": "drop-teacher-refusals-before-training",
  "title": "Drop the teacher's refusals before training, so that the student does not learn to refuse",
  "pageTitle": "Drop teacher refusals before training",
  "description": description,
  "summary": "Orbit distills a support assistant from a larger teacher model, and the teacher sometimes refuses an ordinary request. What shipped put every output into the training set, so the student learned the refusals too and now refuses requests that it could answer. A worked Python example checks each target before training and drops the ones that begin with a refusal phrase, counted by phrase: ten inline pairs, a tuple of texts, strip and lower in a chain, startswith with a tuple, a function that returns a value or None, two lists from one loop, counting with get, its exact output, an animation of the ten outputs with what shipped and what the rule decides, and one practice variation for a refusal after a polite first sentence.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A filter on teacher outputs before training, with a report of what it dropped",
    "Text methods in a chain: strip and lower",
    "startswith with a tuple of texts",
    "A function that returns a value or None, and is None",
    "Two lists from one loop, returned together",
    "Splitting a text into sentences with replace and split (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/drop-teacher-refusals-before-training.json').write_text(text, encoding='utf-8')
print('written')
