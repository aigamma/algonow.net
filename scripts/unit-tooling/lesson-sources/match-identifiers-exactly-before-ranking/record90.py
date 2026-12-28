"""Run with the repository as the working directory."""
import json, pathlib
description = "Asked about error E-4012, the assistant explained E-4021, the most similar chunk. A worked Python example keeps only chunks that hold the code."
record = {
  "slug": "match-identifiers-exactly-before-ranking",
  "title": "Match the identifiers of a query exactly before ranking, so that a look-alike code does not answer for the one that was asked",
  "pageTitle": "Match identifiers exactly before ranking",
  "description": description,
  "summary": "Orbit's support assistant finds help chunks by similarity. A customer asked what error E-4012 means, the most similar chunk was about E-4021, and the assistant explained the wrong error; asked about a code with no page at all, it was handed chunks about other errors. A worked Python example treats a token with a digit and a letter as an identifier, keeps only the chunks that hold every identifier of the query, and ranks those by similarity: six inline chunks, questions to single signs, strip with signs, a set and one set inside another, sorted with a key, its exact output, an animation of the chunks with what shipped and what the rule hands over, and one practice variation for order numbers, which have no letter.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "An exact match on identifiers before a ranking by similarity",
    "isdigit and isalpha on single signs, with two names set in a loop",
    "strip with signs, and upper",
    "A set, and one set inside another",
    "sorted with a key and a minus sign for highest first",
    "Counting the digits of a token (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/match-identifiers-exactly-before-ranking.json').write_text(text, encoding='utf-8')
print('written')
