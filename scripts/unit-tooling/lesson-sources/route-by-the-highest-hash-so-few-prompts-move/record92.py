"""Run with the repository as the working directory."""
import json, pathlib
description = "A fifth replica was added and most prompts went to a replica that had never seen them. A worked Python example routes by the highest hash."
record = {
  "slug": "route-by-the-highest-hash-so-few-prompts-move",
  "title": "Route by the highest hash, so that adding a replica moves only the prompts that go to it",
  "pageTitle": "Route by the highest hash",
  "description": description,
  "summary": "Each replica of Orbit's model keeps the long system prompts that it has worked on, so a request is fast on a replica that has seen its prompt before. The balancer that shipped sent a prompt to the replica at the remainder of its hash, and when a fifth replica was added most prompts went to a replica that had never seen them. A worked Python example gives every pair of a prompt and a replica a hash and sends the prompt to the replica with the highest one: twelve inline prompts, SHA-256 from hashlib read as a number, the remainder as a place, max with a key, a function handed over as a value, its exact output, an animation of the prompts both ways as the fifth replica comes in, and one practice variation for a replica that is down.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Routing by the highest hash of prompt and replica, so that a change of replicas moves few prompts",
    "hashlib.sha256 and int with base 16: a text as a number that is the same in every process",
    "The remainder as a place in a list",
    "max with a key",
    "A function handed over as a value",
    "A list of what is left after a set is taken out (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/route-by-the-highest-hash-so-few-prompts-move.json').write_text(text, encoding='utf-8')
print('written')
