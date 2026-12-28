"""Run with the repository as the working directory."""
import json, pathlib
description = "A batch job of one tenant stood in front of everybody else in a shared queue. A worked Python example serves the tenants by turns."
record = {
  "slug": "take-turns-between-tenants-in-the-queue",
  "title": "Take turns between tenants in the queue, so that a batch job of one tenant does not stand in front of everybody else",
  "pageTitle": "Take turns between tenants in the queue",
  "description": description,
  "summary": "Orbit serves the model of several tenants from one queue, in the order of arrival. One tenant started a batch job and put eight requests into the queue at once, and two tenants with a person waiting at a screen stood behind all eight. A worked Python example lets the tenants take turns: the next request is the first one of the tenant that was served longest ago. Eleven inline requests, a function handed over as a value, pop with a place, get with a default, while with or and a list as a condition, setdefault to group by key, its exact output, an animation of the same requests both ways on one axis of ticks, and one practice variation in which a tenant can have only so many requests waiting.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Turns between tenants: the next request is the first one of the tenant that was served longest ago",
    "pop with a place, and a tuple taken apart into three names",
    "get with a default for a key that is not there yet",
    "while with or, and a list as a condition",
    "setdefault to group values by key",
    "A limit on the waiting requests of one tenant (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/take-turns-between-tenants-in-the-queue.json').write_text(text, encoding='utf-8')
print('written')
