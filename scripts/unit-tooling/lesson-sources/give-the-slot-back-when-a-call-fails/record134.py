"""Run with the repository as the working directory."""
import json, pathlib
description = "A limit on calls in flight lost a slot with every failed call, until it refused everything. A worked Python example gives the slot back in finally."
record = {
  "slug": "give-the-slot-back-when-a-call-fails",
  "title": "Give the slot back when a call fails, so that a limit on calls in flight does not close for good",
  "pageTitle": "Give the slot back when a call fails",
  "description": description,
  "summary": "Orbit's gateway lets at most three calls to the model run at once and counts the slots that are taken. As shipped, a slot was given back on the line after the call, which a call that raises an error never reaches, so every failed call cost a slot, and after the third the gateway refused every request with no call running. A worked Python example takes the slot before try and gives it back in finally: on ten inline requests, three of whose calls fail, what shipped answers 4 and refuses 3 with 3 slots lost, and the rule answers 7 and loses none, while the caller still gets each error. A dictionary for the state, a function handed in, an early return, try and finally, return inside try, two kinds of error in one except, its exact output, an animation of both versions request by request, and one practice variation that counts the calls that ran out of time and raises the error again.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "try and finally: give back what was taken, however the work ends",
    "Why the line after a call is skipped when the call raises",
    "Take before try, so that a refusal gives nothing back",
    "return inside try, and an error that passes through finally unchanged",
    "Two kinds of error in one except",
    "except beside finally, with a bare raise (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/give-the-slot-back-when-a-call-fails.json').write_text(text, encoding='utf-8')
print('written')
