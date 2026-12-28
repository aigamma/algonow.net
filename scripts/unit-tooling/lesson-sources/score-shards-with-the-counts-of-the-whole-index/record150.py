"""Run with the repository as the working directory."""
import json, pathlib
description = "A page with one word of the query came before every page with both, because each shard counted alone. A worked Python example gathers the counts first."
record = {
  "slug": "score-shards-with-the-counts-of-the-whole-index",
  "title": "Score every shard of a keyword index with the document counts of the whole index, gathered first, and not each with its own",
  "pageTitle": "Score shards with the counts of the whole index",
  "description": description,
  "summary": "Orbit's help center search keeps its documents in two shards, one for each product, and every shard weighed a word of the query by how few of its own documents have it. Nearly every billing page says invoice, so the word weighed little there and much in the API shard: for the query download invoice two API pages with one word came before every billing page with both. A worked Python example asks every shard for its counts, adds them up, and scores all shards with the same numbers: one of the best three has every word as shipped, and all three with the rule. A set written with braces and in, a dictionary of dictionaries, two values from one function, math.log, counts added up with get, pairs sorted with a minus sign, update, its exact output, an animation of both scores of ten documents, and one practice variation in which every shard sends its best k and not its share of k. Measured on a seeded index of 1,200 documents in four shards.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Scores are compared only when they were made with the same counts",
    "Gather the document counts of every shard before any shard scores",
    "A set with braces, in on a set, and a dictionary of dictionaries",
    "Return two values from a function and take them apart",
    "Sort pairs with a minus sign for the highest score first, and equal scores by name",
    "Every shard sends its best k, because all of the best k can be in one shard (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-shards-with-the-counts-of-the-whole-index.json').write_text(text, encoding='utf-8')
print('written')
