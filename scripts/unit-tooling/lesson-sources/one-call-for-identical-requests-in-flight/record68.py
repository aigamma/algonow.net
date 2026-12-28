"""Run with the repository as the working directory."""
import json, pathlib
description = "A burst of identical requests hit an empty cache, and each made its own model call. A worked Python example lets them wait for the one call in flight."
record = {
  "slug": "one-call-for-identical-requests-in-flight",
  "title": "Let identical requests that arrive together wait for one model call, so that a burst does not multiply the cost",
  "pageTitle": "One call for identical requests in flight",
  "description": description,
  "summary": "Orbit keeps model answers in a cache. Then a page linked to one question, many users asked it within the same seconds, and every request that came before the first three-second call had finished started a call of its own: nine model calls for two answers, since the cache was filled too late for the others. A worked Python example lets a request whose answer is already being worked on wait for that call and start none, which saves waiting as well as calls: twelve inline requests, a dictionary as memory, if with elif and else, a list of pairs as the result, zip, its exact output, an animation of the requests on one clock both ways, and one practice variation that lets an answer in the cache be used for a minute.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "One call for identical requests that are in flight together",
    "A dictionary as memory, with in and not in",
    "if, elif, and else for three cases",
    "A list of pairs as a result, and zip over two lists",
    "An answer that may be used for a time to live (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/one-call-for-identical-requests-in-flight.json').write_text(text, encoding='utf-8')
print('written')
