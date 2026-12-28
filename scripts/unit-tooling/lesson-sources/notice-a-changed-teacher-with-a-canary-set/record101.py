"""Run with the repository as the working directory."""
import json, pathlib
description = "The name of the teacher stayed and the model behind it changed, so half of a labeling run went wrong. A worked Python example checks a canary set."
record = {
  "slug": "notice-a-changed-teacher-with-a-canary-set",
  "title": "Notice a changed teacher: label a small fixed set of tickets again before every part of a run, and stop when too few labels are the same",
  "pageTitle": "A canary set for a changed teacher",
  "description": description,
  "summary": "Orbit labels support tickets with a teacher model over four days, to train a student. On the third day another model stood behind the name of the teacher; the script that shipped checked the name and went on, so half of the labels came from a teacher that files refund tickets under billing. A worked Python example keeps a canary set, ten tickets with the labels of the start, labels it again before each part, and stops when too few labels are the same: inline labels for four days, a loop over triples, zip with strict=True so that a missing label is refused, a count in a loop, a share against a limit, raise ValueError for an empty list, its exact output, an animation of the labels of each day, and one practice variation that counts what changed by pairs.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A canary set: a small fixed set of inputs with trusted outputs, run again before each part of a job",
    "zip over two lists, and strict=True so that a missing item is refused",
    "A count in a loop, and a share compared with a limit",
    "A loop over triples, each taken apart into three names",
    "raise ValueError for an empty list, before a division",
    "A dictionary with a pair as its key (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/notice-a-changed-teacher-with-a-canary-set.json').write_text(text, encoding='utf-8')
print('written')
