"""Run with the repository as the working directory."""
import json, pathlib
description = "A parser took what followed the first marker, and four labels became eleven. A worked Python example reads the last answer and checks it against the set."
record = {
  "slug": "take-the-teacher-answer-after-the-last-marker",
  "title": "Take the answer of the teacher after the last marker, and set aside every output that has no usable one",
  "pageTitle": "Take the answer after the last marker",
  "description": description,
  "summary": "Orbit distills a large model into a small classifier, and its teacher reasons first and ends with a marked answer. The parser that shipped took whatever followed the first marker: where the reasoning held the marker too, a piece of the reasoning became the label, and the training file had eleven different labels where the task has four. A worked Python example takes what follows the last marker, cleans it, keeps it only when it is one of the labels, and sets every other output aside with its reason: twelve inline outputs, partition and rpartition, strip with a value, two values returned, is None, its exact output, an animation of where each way cuts, and one practice variation for a note under the answer.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Reading a label out of a model output: the last marker, checked against a set",
    "partition and rpartition, and three names for three parts",
    "strip with a value, and lower",
    "Two values returned, and is None",
    "The first line that holds any text, with splitlines (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/take-the-teacher-answer-after-the-last-marker.json').write_text(text, encoding='utf-8')
print('written')
