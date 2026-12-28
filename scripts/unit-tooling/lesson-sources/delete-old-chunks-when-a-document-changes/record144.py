"""Run with the repository as the working directory."""
import json, pathlib
description = "A document was cut from five chunks to three, and the old two stayed in the index. A worked Python example removes what a document no longer has."
record = {
  "slug": "delete-old-chunks-when-a-document-changes",
  "title": "Delete old chunks when a document changes, so that the index holds what the documents hold and nothing else",
  "pageTitle": "Delete old chunks when a document changes",
  "description": description,
  "summary": "Orbit's assistant answers from an index in which a chunk is filed under its document and its place, and a nightly job wrote the chunks of every changed document without removing any: when the refund policy was cut from five chunks to three, the old fourth and fifth stayed, and the assistant went on reading a refund window that the policy no longer has. A worked Python example removes, when a document is written again, every chunk that the index holds for it and the new text does not have, and all chunks of a document that was taken down: of ten chunks as shipped four are from text that is gone, and with the rule six are left. A name made with an f-string, rsplit from the right, enumerate with a start, collect first and then del, += on a list, sets and &, pairs that sort, a slice, its exact output, an animation of both indexes row by row, and one practice variation for a document that could not be read. Measured on a seeded collection that is edited for a year.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "An index is kept true by removing as well as by writing",
    "Remove the chunks that a changed document no longer has, and those of a document that was taken down",
    "rsplit from the right, and enumerate with a start",
    "Collect the keys first, then del: a dictionary cannot change under a loop",
    "Sets and & for shared words, and pairs that sort",
    "None is not an empty list: a document that could not be read keeps its chunks (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/delete-old-chunks-when-a-document-changes.json').write_text(text, encoding='utf-8')
print('written')
