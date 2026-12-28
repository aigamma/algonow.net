"""Run with the repository as the working directory."""
import json, pathlib
description = "A teacher model leaned to the option it read first, and billing always stood first. A worked Python example asks in every rotation and averages."
record = {
  "slug": "ask-the-teacher-with-the-options-in-every-order",
  "title": "Ask the teacher with the options in every order, and average the shares of each label",
  "pageTitle": "Ask the teacher with the options in every order",
  "description": description,
  "summary": "Orbit distills a ticket classifier from a large teacher model. Every ticket goes to the teacher with the same four labels, always in the same order, and the teacher's shares become the soft label. This teacher leaned a little to whatever it read first; billing always stood first, so for 3 of 8 tickets it became the top label though the ticket was about something else. A worked Python example asks once for every rotation of the options, takes every share back to the label that stood at its place, and averages: the top label is right for 8 of 8 tickets, and billing gets 0.27 of all shares where it got 0.42. A list turned with two slices, zip of labels with shares, a dictionary filled with zeros and added to, enumerate, index, the best so far in a loop, its exact output, an animation of the four asks of one ticket, and one practice variation that measures the lean to a place.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Soft labels from a teacher that is asked once for every rotation of its options, with the shares of a label averaged",
    "A list turned with two slices",
    "zip to pair each share with the label that stood at its place",
    "A dictionary filled with zeros and added to in a loop",
    "enumerate and index, to tell a place from a label",
    "The lean to a place, measured over every rotation (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/ask-the-teacher-with-the-options-in-every-order.json').write_text(text, encoding='utf-8')
print('written')
