"""Run with the repository as the working directory."""
import json, pathlib
description = "In turn, a short request waited 24 seconds behind a long one beside an idle replica. A worked Python example holds one queue for all the replicas."
record = {
  "slug": "one-queue-in-front-of-all-replicas",
  "title": "Hold requests in one queue in front of all replicas, so that a short request does not wait behind a long one while another replica is idle",
  "pageTitle": "One queue in front of all replicas",
  "description": description,
  "summary": "Orbit serves its model from three replicas, and the balancer hands out requests in turn. Most requests need three seconds and a few are long generations of half a minute, so a short request was handed to a replica in the middle of a long one and waited 24 seconds while another replica stood idle. A worked Python example holds the requests in one queue and gives each to the replica that is free first: twelve inline requests, a list times a number, the remainder for taking turns, min with a key, a function handed over as a value, max of two seconds, its exact output, an animation of the same requests both ways on one axis of seconds, and one practice variation in which a new replica is not ready from the start.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "One queue for all replicas: a request is bound to a replica only when one is free",
    "min with a key for the place of the lowest value",
    "A function handed over as a value",
    "A list times a number, and one entry replaced",
    "A copy of a list in place of a second name (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/one-queue-in-front-of-all-replicas.json').write_text(text, encoding='utf-8')
print('written')
