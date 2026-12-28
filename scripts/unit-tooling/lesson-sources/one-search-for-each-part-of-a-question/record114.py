"""Run with the repository as the working directory."""
import json, pathlib
description = "A question with two parts got the answer to one: the longer part took every chunk. A worked Python example searches each part alone and takes turns."
record = {
  "slug": "one-search-for-each-part-of-a-question",
  "title": "One search for each part of a question, with turns between the results, so that every part has a chunk to be answered from",
  "pageTitle": "One search for each part of a question",
  "description": description,
  "summary": "Orbit's handbook assistant hands a model the three chunks that match a question best. A question with two parts was searched as one text, the part with more words drew every chunk to itself, and the model made up the answer to the other part. A worked Python example searches each part alone and lets the results take turns until the room is full, passing over a chunk that is already taken: of two parts, one can be answered as shipped and both with the rule. A set of words and the words that two sets share, math.sqrt behind a guard, sort with a key function that returns a pair, a slice, a list of places, a loop inside a loop inside a loop with a flag that ends it, an animation of the three searches, and one practice variation with a floor under the matches.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "One search for each part of a question, and turns between the results",
    "A set of words, and the words that two sets share with &",
    "sort with a key function that returns a pair: the best first, equal ones by name",
    "A list of places, one for each list that is read in turns",
    "A while loop inside a for loop inside a while loop, and a flag that ends it",
    "A new list of the pairs that reach a floor, without changing the list handed over (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/one-search-for-each-part-of-a-question.json').write_text(text, encoding='utf-8')
print('written')
