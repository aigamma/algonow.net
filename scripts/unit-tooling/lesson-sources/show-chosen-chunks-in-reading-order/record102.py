"""Run with the repository as the working directory."""
import json, pathlib
description = "The best chunk was the last step of a guide, so an answer began with deleting the data. A worked Python example shows chosen chunks in reading order."
record = {
  "slug": "show-chosen-chunks-in-reading-order",
  "title": "Choose chunks by score, and show the chosen chunks of one document in the order in which they stand in it",
  "pageTitle": "Chosen by score, shown in reading order",
  "description": description,
  "summary": "Orbit's support assistant put the retrieved chunks into the prompt best first. For a question about moving data, the best chunk was the last step of the guide, so the answer began with it: delete the data of the old workspace. A worked Python example keeps the choice by score and changes only the order: the chosen chunks of one document stand as they stand in that document, and the document of the best chunk comes first. Seven inline chunks as tuples, sorted with a key and a minus sign, a slice, enumerate, a dictionary that remembers the first place of each document, a pair as a sort key, its exact output, an animation in which the four chunks move into reading order, and one practice variation that marks the place of a step that was not chosen.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Choosing by one order and showing by another: retrieved chunks in reading order",
    "sorted with a key, and a minus sign for highest first",
    "A pair as a sort key: first by the document, then by the place",
    "enumerate, and a dictionary that remembers the first place of each document",
    "A slice for the first k of a sorted list",
    "The item before in a name of its own, to find a gap (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/show-chosen-chunks-in-reading-order.json').write_text(text, encoding='utf-8')
print('written')
