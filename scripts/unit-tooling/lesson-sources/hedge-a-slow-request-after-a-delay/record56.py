"""Run with the repository as the working directory."""
import json, pathlib
description = "A slow replica held one reply in a hundred for three seconds. A worked Python example asks a second replica after a delay and takes the first answer."
record = {
  "slug": "hedge-a-slow-request-after-a-delay",
  "title": "Ask a second replica when the first one is slow, and take the answer that comes first",
  "pageTitle": "Hedge a slow request after a delay",
  "description": description,
  "summary": "Orbit's assistant sends every request to one replica of its model. Most answers come in under half a second, and now and then a replica takes seconds. The client that shipped asked again only after a timeout of three seconds, so a slow call was felt almost in full. A worked Python example asks a second replica once nine in ten first attempts would have answered, and takes whichever answer comes first: twenty inline calls, a percentile by the nearest rank, min of two moments, a function handed to another function, two values returned at once, its exact output, an animation of the calls on one clock, and one practice variation that stops the attempt that lost.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A second attempt after a delay, and the first answer wins",
    "The delay from a percentile of the first attempts",
    "min of two moments on one clock",
    "A function handed to another function",
    "Replica seconds when the losing attempt is stopped (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/hedge-a-slow-request-after-a-delay.json').write_text(text, encoding='utf-8')
print('written')
