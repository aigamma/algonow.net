"""Run with the repository as the working directory."""
import json, pathlib
description = "After cleaning, the old places of a marked span point at other characters. A worked Python example notes where each kept character was and moves the spans."
record = {
  "slug": "move-the-spans-when-you-clean-the-text",
  "title": "Move the spans when you clean the text, so that every mark stays on its words",
  "pageTitle": "Move the spans when you clean the text",
  "description": description,
  "summary": "Orbit trains a model to find the order number, the name and the address in a ticket, from spans that people marked: the place where a piece starts and the place where it ends, counted in characters. A cleaning step that makes one space of every run of blanks was added, the spans stayed where they were, and no line failed, since a slice of a string never fails. A worked Python example cleans a ticket one character at a time, writes down the place of each character that it keeps, and moves each span by counting the kept characters before its start and its end. enumerate, isspace, a list with [-1] and pop, continue, two values returned and taken apart, bisect.bisect_left, a slice, split and join, !r in an f-string, its exact output, an animation with the ticket in cells, and one practice variation that also leaves out characters that cannot be seen. Measured on 4,000 seeded tickets: with the old places 6,086 of 9,823 spans marked other characters, with the rule none, and a search for the marked words found another place for 1,241.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A span is two places in one text: when the text changes, the places have to change with it",
    "Clean one character at a time: enumerate, isspace, a list with [-1] and pop, continue",
    "Two values returned and taken apart, and a list of places as long as the cleaned text",
    "bisect.bisect_left counts the items of a sorted list that are under a value",
    "A slice never fails, so a wrong span raises no error: look at what it marks",
    "Leave out characters that cannot be seen without losing the places (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/move-the-spans-when-you-clean-the-text.json').write_text(text, encoding='utf-8')
print('written')
