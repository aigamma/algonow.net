"""Run with the repository as the working directory."""
import json, pathlib
description = "A plan sized every adapter as if its layer were square, and the run came out five times larger. A worked Python example counts each from its own shape."
record = {
  "slug": "count-adapter-parameters-before-the-run",
  "title": "Count the parameters of the adapters layer by layer before the run, so that the size is known and not assumed",
  "pageTitle": "Count adapter parameters before the run",
  "description": description,
  "summary": "Orbit fine-tunes its model with low-rank adapters, which add the rank times rows plus columns for each layer they sit on. The plan that shipped took two times the rank times the hidden width for every layer, as if all weights were square, and the run was nearly five times the size it promised: the head alone was two thirds of it. A worked Python example counts every adapter from the shape of its own layer: ten inline layers, a list of triples, split and the last part of a name, a dictionary filled in a loop, max with a key, numbers printed with commas, its exact output, an animation of the two bars for each layer, and one practice variation that gives the head a rank of its own.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "The size of a low-rank adapter from the shape of its layer",
    "A list of triples, taken apart in the for",
    "split and the last part of a name",
    "A dictionary filled in a loop, and max with a key",
    "A rank for each kind of layer with get (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/count-adapter-parameters-before-the-run.json').write_text(text, encoding='utf-8')
print('written')
