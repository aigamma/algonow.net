"""Run with the repository as the working directory."""
import json, pathlib
description = "In a burst, a replica spent 18 seconds on answers that nobody was waiting for. A worked Python example refuses a request that would wait too long."
record = {
  "slug": "refuse-a-request-that-would-wait-too-long",
  "title": "Refuse a request at the door when its answer could not come in time, so that the ones you accept are answered",
  "pageTitle": "Refuse requests that would wait too long",
  "description": description,
  "summary": "Orbit's model replica answers one request at a time, in two seconds, and a caller waits five. The server that shipped put every request in line, so in a burst the line grew past five seconds and the replica worked on answers that nobody was waiting for: 3 of 12 came in time. A worked Python example looks at the line when a request arrives and refuses it at once when its answer could not come in time: twelve inline arrivals, max of two moments, one number that carries the state of the line, None for a refusal, continue, its exact output, an animation of both runs on one clock, and one practice variation that tells a refused caller when to come back.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Refuse at arrival when the wait would pass the caller's patience",
    "One number for the state of a line: when the replica is free",
    "max of two moments, and None for a refusal",
    "continue, and counting with is not None",
    "Tell a refused caller when to come back (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/refuse-a-request-that-would-wait-too-long.json').write_text(text, encoding='utf-8')
print('written')
