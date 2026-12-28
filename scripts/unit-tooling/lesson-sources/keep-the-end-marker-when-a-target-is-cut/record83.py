"""Run with the repository as the working directory."""
import json, pathlib
description = "Targets were cut after the end marker was added, so long replies lost it and the student never stopped. A worked Python example cuts first, then ends."
record = {
  "slug": "keep-the-end-marker-when-a-target-is-cut",
  "title": "Keep the end marker when a target is cut, so that the student learns where a reply stops",
  "pageTitle": "Keep the end marker when a target is cut",
  "description": description,
  "summary": "Orbit distills a large model into a small one that writes short replies. The replies of the teacher are the targets, with room for 12 tokens, and the script added the end marker to each reply and then cut the target. Every reply of more than 11 words lost its marker, and the student learned that a long reply never ends. A worked Python example cuts first and ends afterwards, so that every target ends with the marker: eight inline replies, split, a slice for the first few, append, the order of two lines, why a slice to minus one makes a limit of zero dangerous, raise for a limit that cannot work, the last item of a list, its exact output, an animation of every reply as a row of tokens both ways, and one practice variation that cuts at the end of a sentence.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The end marker of a training target, and the room it needs",
    "A slice for the first few, and append: the order of two lines",
    "Why a slice to minus one is not an empty slice",
    "raise ValueError for an argument that cannot work",
    "Walking back to the last word that ends a sentence (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-the-end-marker-when-a-target-is-cut.json').write_text(text, encoding='utf-8')
print('written')
