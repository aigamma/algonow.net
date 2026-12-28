"""Run with the repository as the working directory."""
import json, pathlib
description = "A cache keyed by the prompt gave one tenant, model or system prompt the answer made for another. A worked Python example keys it by all that matters."
record = {
  "slug": "key-the-cache-by-everything-that-changes-the-answer",
  "title": "Key the cache by everything that changes the answer, so that nobody gets an answer that was made for somebody else",
  "pageTitle": "Key the cache by all that changes the answer",
  "description": description,
  "summary": "The gateway of Orbit keeps the answers of the model in a cache, under the prompt. Then a second tenant came, a new model took a share of the traffic, the system prompt changed, and some requests asked for a shorter answer: the cache gave each of them the answer made for the first, and nothing failed. A worked Python example makes the key of every field that changes the answer, written as JSON with sorted names and hashed. A row taken apart in a for line, json.dumps with sort_keys, encode, hashlib.sha256, a function handed over as a value, and zip with strict are explained. On a seeded day of 20,000 requests 15,041 got an answer made for other settings with the prompt as the key, and none with the rule, which called the model 7,014 times where 2,357 calls were made before. A cache emptied at every deploy, the tenant in the key, an answer kept for a hundredth of the day, and the id in the key are measured beside it. One practice variation keeps answers that are meant to vary out of the cache.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Make a cache key of every field that changes the answer, and of no other",
    "json.dumps with sort_keys and separators, for one text whatever the order of the names",
    "encode, hashlib.sha256 and hexdigest, for a key of one length",
    "A row taken apart in a for line, and a dictionary built from it",
    "A function handed over as a value, and zip with strict",
    "A request whose answer is meant to vary kept out of the cache (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/key-the-cache-by-everything-that-changes-the-answer.json').write_text(text, encoding='utf-8')
print('written')
