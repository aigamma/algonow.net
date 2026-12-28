"""Run with the repository as the working directory."""
import json, pathlib
description = "An embedder read 20 words of a chunk and dropped the rest without an error. A worked Python example measures first and splits what does not fit."
record = {
  "slug": "split-a-chunk-the-embedder-cannot-read-whole",
  "title": "Split a chunk that is longer than the embedder reads, so that every word is in some vector",
  "pageTitle": "Split a chunk the embedder cannot read whole",
  "description": description,
  "summary": "Orbit embeds every chunk of its help pages for search. An embedding model reads a fixed number of tokens and no more, and a chunk that was longer was not refused: the embedder made a vector of the first part and reported nothing about the rest. Three of seven chunks were longer than the 20 words of the lesson's stand-in embedder, so 55 of 165 words were in no vector and three of five questions found another chunk. A worked Python example measures every chunk against the limit first and splits what does not fit into pieces of whole sentences, each with a vector under the name of its chunk: 13 vectors, every word in one, and the right chunk for 5 of 5 questions. A slice that stops at the limit, a set built in a loop, the words two sets share, a list that is put away and started again, raise ValueError, its exact output, an animation of what the embedder reads, and one practice variation that cuts a sentence that is too long.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A chunk measured against the limit of the embedder before it is embedded, and split into pieces of whole sentences that fit",
    "A slice that stops at a limit and raises no error",
    "A set built in a loop, and the words two sets share",
    "A list that is put away and started again",
    "raise ValueError for what must not pass in silence",
    "A long sentence cut into parts of nearly equal length (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/split-a-chunk-the-embedder-cannot-read-whole.json').write_text(text, encoding='utf-8')
print('written')
