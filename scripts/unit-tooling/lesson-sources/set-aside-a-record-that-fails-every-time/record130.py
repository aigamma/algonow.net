"""Run with the repository as the working directory."""
import json, pathlib
description = "One ticket with a bad amount stopped a whole stream: every run died on it. A worked Python example counts the tries first, then sets the ticket aside."
record = {
  "slug": "set-aside-a-record-that-fails-every-time",
  "title": "Set aside a record that fails every time, so that one bad record does not stop every record behind it",
  "pageTitle": "Set aside a record that fails every time",
  "description": description,
  "summary": "Orbit's pipeline reads refund tickets from a stream, and a supervisor starts the worker again at its saved place after every crash. One ticket had an amount that was no number: every run died on it, and every ticket behind it waited. A worked Python example counts the tries for a ticket in the store before the work begins, and sets a ticket aside with its count after three, so that the place can move: of ten inline tickets, what shipped writes 5 and stays at the sixth, and the rule writes 8 and sets 2 aside. A tuple taken apart, get with a default, raise with the name of an error, a dictionary in a dictionary, a function handed to a function, a while with two conditions, try and except, the name of the kind of an error, its exact output, an animation of the runs, and one practice variation in which an outage must not send good tickets aside.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A count of tries that is written before the work, in a store that outlives the run",
    "A record set aside with its count after a limit, so that the place can move",
    "get with a default, and a dictionary in a dictionary",
    "raise with the name of an error, and try with except Exception as problem",
    "A function handed to a function, and a while with two conditions",
    "A try that ends in an outage is not counted, and the error is sent on (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/set-aside-a-record-that-fails-every-time.json').write_text(text, encoding='utf-8')
print('written')
