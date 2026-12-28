"""Run with the repository as the working directory."""
import json, pathlib
description = "One added sentence moved every chunk id to another text. A worked Python example makes the id from the document and a hash of the chunk's own text."
record = {
  "slug": "name-chunks-by-content-not-by-position",
  "title": "Name a chunk by its document and its own text, so that its id does not change when other chunks move",
  "pageTitle": "Name chunks by content, not by position",
  "description": description,
  "summary": "Orbit's retrieval evaluation names the right chunk for each question by its id, and the id was the document and the place of the chunk in it. One sentence was added near the top of the handbook, every chunk below it moved down one place, and four of five gold ids pointed at another text, so the evaluation reported a collapse that was not there. A worked Python example makes the id from the document and a hash of the chunk's own text, so that a chunk keeps its id wherever it moves and a changed text is noticed: two inline versions of one document, hashlib and encode, a slice, enumerate, its exact output, an animation of where each id points after the edit, and one practice variation for a text that stands three times.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "An id made from what a thing is, and not from where it stands",
    "hashlib.sha256, encode, and hexdigest",
    "A slice of a text, and split with join",
    "enumerate, and a function handed over as a value",
    "Counting with a dictionary and get (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/name-chunks-by-content-not-by-position.json').write_text(text, encoding='utf-8')
print('written')
