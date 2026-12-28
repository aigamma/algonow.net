"""Run with the repository as the working directory."""
import json, pathlib
description = "A teacher labeled whole tickets, and the student read twelve words of each. A worked Python example cuts first, then labels, and counts what changes."
record = {
  "slug": "label-the-text-the-student-will-see",
  "title": "Label the text that the student will see, so that the teacher never names something that the student cannot read",
  "pageTitle": "Label the text the student will see",
  "description": description,
  "summary": "Orbit distills a large model into a small classifier of support tickets. The teacher read each ticket whole and the student reads only the first twelve words, so in tickets that tell their story first the label named a request that the student never saw, and its agreement stopped rising. A worked Python example cuts each text as the student will see it before the teacher labels it, and names the tickets whose label the cut changes: twelve inline tickets, a list of pairs, lower, in on a text, split, a slice of a list, join, a dictionary built in a loop, its exact output, an animation of the tickets word by word, and one practice variation that keeps the start and the end of a long ticket.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Labels made on the input that the student will see",
    "split, a slice of a list, and join",
    "lower, and in on a text",
    "A dictionary built in a loop, and two of them compared",
    "The start and the end of a list with two slices (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/label-the-text-the-student-will-see.json').write_text(text, encoding='utf-8')
print('written')
