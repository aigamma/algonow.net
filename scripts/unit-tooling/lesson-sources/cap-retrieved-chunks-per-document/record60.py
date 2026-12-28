"""Run with the repository as the working directory."""
import json, pathlib
description = "Four of five retrieved chunks came from one long handbook, and half of the answer stayed outside. A worked Python example caps the chunks of a document."
record = {
  "slug": "cap-retrieved-chunks-per-document",
  "title": "Cap the chunks that one document may put in the context, so that other documents get a place",
  "pageTitle": "Cap retrieved chunks per document",
  "description": description,
  "summary": "Orbit's assistant answers from five retrieved chunks. The retriever that shipped took the five best scores, and one long handbook that uses the words of nearly every question took four of them, so a chunk with half of the answer stayed outside. A worked Python example walks the chunks in order of score and passes over a chunk whose document already has two in the context: twelve inline chunks, sorted with a key, a dictionary of counts with get, continue and break, zip for two columns, its exact output, an animation of the walk, and one practice variation that fills the places a cap leaves free.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A cap on the chunks of one document in the context",
    "sorted with a key of a pair, best score first",
    "A dictionary of counts with get",
    "continue to pass over, break to stop",
    "Fill the places that a cap leaves free (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/cap-retrieved-chunks-per-document.json').write_text(text, encoding='utf-8')
print('written')
