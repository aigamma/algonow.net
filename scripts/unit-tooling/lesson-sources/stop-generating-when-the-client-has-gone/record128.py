"""Run with the repository as the working directory."""
import json, pathlib
description = "A server went on generating after the client had closed the tab. A worked Python example looks at the connection every few tokens and stops."
record = {
  "slug": "stop-generating-when-the-client-has-gone",
  "title": "Stop generating when the client has gone, and give the slot to the next request",
  "pageTitle": "Stop generating when the client has gone",
  "description": description,
  "summary": "Orbit's assistant streams an answer token by token. A user who has seen enough closes the tab, and the server that shipped went on to the end of the answer all the same: for the eight requests here, 605 of 1,140 tokens were made after the client had left, on a model slot that the next request was waiting for. A worked Python example looks at the connection every 8 tokens, and once before the first token, and stops when the client has gone: 544 tokens made, 9 of them unread, and the last request starts after 444 tokens of work where it waited for 1,040. A while loop that counts, the rest of a division for every so many rounds, break, and with not, None for never, max with zero, its exact output, an animation of the eight answers and the one slot, and one practice variation for a call that several callers share.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A streamed answer that stops when its client has left, with a look at the connection every few tokens and before the first",
    "A while loop that counts, and break",
    "The rest of a division, for every so many rounds",
    "and with not, and what is not run after a false and",
    "None for never, which is not zero",
    "A call that stops only when its last caller has left (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/stop-generating-when-the-client-has-gone.json').write_text(text, encoding='utf-8')
print('written')
