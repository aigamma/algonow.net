"""Run with the repository as the working directory."""
import json, pathlib
description = "A candidate model answered live tickets in the shadow of the live one, and its refunds were paid. A worked Python example lets a shadow run only read."
record = {
  "slug": "run-a-shadow-model-with-tools-that-only-note",
  "title": "Run a shadow model with tools that only note, so that a trial on live tickets pays nothing",
  "pageTitle": "A shadow model with tools that only note",
  "description": description,
  "summary": "Orbit tries a candidate model on its support tickets before a switch: it answers the same live tickets in the shadow of the model in use, and its answers are thrown away. It ran through the handler of the live model, with the same tools, so its refunds were paid as well: of eight tickets, three orders twice and two that the live model had refused, 133.00. A worked Python example tells a shadow run that it is one: it comes with a list for notes, it may read, and a call to a tool that is not on the list of reads is written down and not run. Four refunds are paid, all by the live model, and five notes say what the candidate would have done. A dictionary of functions, a call as a name with a dictionary of arguments, a default argument of None, is not None where an empty list would count as false, a set of reads, its exact output, an animation of the eight tickets, and one practice variation in which a shadow that fails must not fail its ticket. Measured on 6,000 seeded tickets: 349 wrong refunds as shipped, none with the rule.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A trial on live requests must be unable to act: the reads are named, and every other call is written down",
    "A dictionary of functions, and a call as a name with a dictionary of arguments",
    "A default argument of None, and is not None where an empty list would count as false",
    "A set of names, and not in",
    "Set arithmetic with the keys of a dictionary",
    "try and except around the one thing that may fail, with the failure written down (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/run-a-shadow-model-with-tools-that-only-note.json').write_text(text, encoding='utf-8')
print('written')
