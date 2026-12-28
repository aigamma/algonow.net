"""Run with the repository as the working directory."""
import json, pathlib
description = "A prompt began with the time of day, so its cached front was written every time and never read. A worked Python example puts the stable part first."
record = {
  "slug": "put-what-never-changes-at-the-front-of-the-prompt",
  "title": "Put what never changes at the front of the prompt, so that a provider's cache can read it again",
  "pageTitle": "Put the stable part of a prompt at the front",
  "description": description,
  "summary": "Orbit's support assistant sends the same rules, tools, and examples with every question, and its provider can cache the front of a prompt and bill it at a tenth when it comes again within five minutes. But every prompt began with the time of day, so every front was new: each request wrote the cache at a quarter more than the plain price, and none read it. A worked Python example puts the parts that never change first, with the mark after them, and counts the hits: of eight requests none is a hit as shipped and six are with the rule, and the bill falls from 24 percent over no cache to 58 percent under it. A tuple of a slice as a dictionary key, whole numbers for money, a function handed over as a value, an animation of both prompts block by block, and one practice variation about the least length that is cached.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A prompt ordered by how seldom its parts change, with a mark after the stable front",
    "Counting hits and writes, since a cache that is never read costs more than none",
    "A tuple of a slice as a dictionary key, where a list cannot be one",
    "in before and, so that a dictionary is read only when the key is there",
    "Whole numbers for money: percent as prices, and a bill in hundredths",
    "A chain of returns that asks about a minimum first (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/put-what-never-changes-at-the-front-of-the-prompt.json').write_text(text, encoding='utf-8')
print('written')
