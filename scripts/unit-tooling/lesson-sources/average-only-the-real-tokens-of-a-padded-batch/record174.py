"""Run with the repository as the working directory."""
import json, pathlib
description = "A text embedded in a padded batch got the mean of its whole row, pads and all, and its query no longer found it. A worked Python example uses the mask."
record = {
  "slug": "average-only-the-real-tokens-of-a-padded-batch",
  "title": "Average only the real tokens of a padded batch, so that a text has the same vector alone and in a batch",
  "pageTitle": "Average only the real tokens of a padded batch",
  "description": description,
  "summary": "Orbit keeps one vector for each help page, the mean of the vectors that the embedding model writes for its tokens. Pages are embedded in batches, and every row of a batch is filled up with pads to the longest text. The code that shipped took the mean of each whole row, so a short page was mostly the vector of a pad, and a query, which is embedded alone, no longer found it. A worked Python example takes the mean only where the mask of the row is 1, and refuses a row without a real token. A list of zeros made by multiplying, a loop over the places of a list, zip with strict over two lists, a loop over the names of a dictionary, and an index and a slice in a row are explained. On a seeded index of 300 pages in batches of 16, 77 queries found their page as shipped and 210 with the rule, whose vectors were those of the pages embedded alone. Batches sorted by length, one page to a call, and a model that writes zeros at a pad are measured too. One practice variation gives a vector a length of one, so that the dot product is the cosine.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Take the mean of token vectors only where the mask is 1, and refuse a row without a real token",
    "A list of zeros made by multiplying, and a loop over the places of a list",
    "zip with strict over two lists, and a number asked directly as true or false",
    "A loop over the names of a dictionary, and a pair returned and taken apart",
    "An index and a slice in a row, and widths and places in an f-string",
    "A vector with a length of one, so that the dot product is the cosine (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/average-only-the-real-tokens-of-a-padded-batch.json').write_text(text, encoding='utf-8')
print('written')
