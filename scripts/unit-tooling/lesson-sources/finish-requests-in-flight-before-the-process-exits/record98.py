"""Run with the repository as the working directory."""
import json, pathlib
description = "On every deploy the old process exited at once and cut answers off in the middle. A worked Python example drains first, within a period of grace."
record = {
  "slug": "finish-requests-in-flight-before-the-process-exits",
  "title": "Finish the requests in flight before the process exits, within a period of grace",
  "pageTitle": "Finish requests in flight before exiting",
  "description": description,
  "summary": "Orbit puts a new version of its model server in place several times a day, and the old process exited the moment it was told to stop. Every request that it was answering was cut off, and a user who was reading a streamed answer saw it end in the middle of a sentence. A worked Python example drains first: after the signal the process takes no new request, lets the ones in flight finish, and exits when none is left or when a period of grace is over. Eight inline requests, two names from a pair, early returns, a text built with an f-string as a result, min and max to hold a number between two limits, startswith, the last item of a list, its exact output, an animation of both ways on a line of seconds, and one practice variation for the seconds in which the balancer still sends.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Draining a process: no new requests, the ones in flight finish, and an exit within a grace",
    "Two names from a pair, and early returns",
    "A text built with an f-string as a result",
    "min and max to hold a number between two limits",
    "startswith, and the last item of a list",
    "One branch less for the seconds of notice (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/finish-requests-in-flight-before-the-process-exits.json').write_text(text, encoding='utf-8')
print('written')
