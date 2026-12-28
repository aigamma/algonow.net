"""Run with the repository as the working directory."""
import json, pathlib
description = "A classifier read 98 percent in validation and 71 in use: one field was the label under another name. A worked Python example scores every field alone."
record = {
  "slug": "find-the-field-that-gives-the-label-away",
  "title": "Find the field that gives the label away, before a model learns to lean on it",
  "pageTitle": "Find the field that gives the label away",
  "description": description,
  "summary": "Orbit trains a classifier that says whether a ticket has to be escalated. It was right for 98 percent of its validation tickets and for 71 percent in use: the export held a field that names who closed the ticket, which is filled in after a person has decided and is empty in use. A worked Python example asks of every field, before any training, how well it predicts the label on its own: a rule for each field from half of sixteen inline tickets, scored on the other half, with a slice that takes every second item, setdefault to group, get with a fallback, sorted for a steady tie, a tuple as a sort key, its exact output, an animation of each field's answers for the eight tickets held back, and one practice variation that scores a field as filled or empty.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Label leakage: a field that is filled in after the decision",
    "A slice with a step for two halves without a random number",
    "setdefault to group, and get with a fallback",
    "A rule scored on records that did not make it",
    "A copy of each dictionary, and what counts as empty (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/find-the-field-that-gives-the-label-away.json').write_text(text, encoding='utf-8')
print('written')
