"""Run with the repository as the working directory."""
import json, pathlib
description = "After a move to a new embedding model most pages vanished from search, and nothing failed. A worked Python example stores the model beside every vector."
record = {
  "slug": "compare-vectors-of-one-embedding-model-only",
  "title": "Compare a query only with vectors of the same embedding model, so that a change of model does not hide the pages that were embedded before it",
  "pageTitle": "Compare vectors of one embedding model only",
  "description": description,
  "summary": "Orbit moved its help search to a new embedding model, and the job that embeds pages only embeds a page when its text has changed. So after the move questions were embedded with the new model and compared with vectors of the old one. Both have the same length, so nothing failed: the pages with old vectors scored like noise and dropped out of the results. A worked Python example stores the name of the model beside every vector, refuses an index that holds two, and embeds the other pages again: of five inline questions, as shipped 2 find their page first, and with one model all 5. A list of zeros, a number built up letter by letter, the remainder as a place, zip with strict=True, a minus sign to sort the best first, raise ValueError with a count, its exact output, an animation of the matches, and one practice variation that keeps the search on the old model while a change is in progress.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The name of the model beside every vector, and a search that refuses an index of two models",
    "Why two vectors of the same length need not be comparable",
    "A list of zeros, a number built up letter by letter, and the remainder as a place",
    "zip with strict=True, three running sums, and a guard before a division",
    "A minus sign to sort the best first, and a list of dictionaries as an index",
    "The newest model that every page has a vector of (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/compare-vectors-of-one-embedding-model-only.json').write_text(text, encoding='utf-8')
print('written')
