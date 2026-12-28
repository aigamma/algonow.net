"""Run with the repository as the working directory."""
import json, pathlib
description = "A heap of priority and id served requests of one priority in the order of their ids. A worked Python example puts the arrival number into the key."
record = {
  "slug": "priority-queue-ties-by-arrival-order",
  "title": "Break ties in a priority queue by order of arrival, so requests of one priority are not served in the order of their ids",
  "pageTitle": "Break ties in a priority queue by arrival",
  "description": description,
  "summary": "Orbit's model gateway serves chat before embedding jobs, and those before batch jobs, from a heap of pairs of a priority and an id. When two priorities are equal a heap compares the ids, so inside a kind the requests were served in the order of their ids, and a job could wait while newer ones went past it. A worked Python example puts the number of the arrival into the key: eight inline requests, heapq.heappush and heapq.heappop on a list, tuples as keys, enumerate, its exact output, an animation of both orders, and one practice variation that serves paid requests first.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "heapq.heappush and heapq.heappop on a plain list",
    "Tuples as keys, compared from the left",
    "enumerate for a number that never repeats",
    "A function passed as an argument",
    "One more thing in a key, and where it has to stand (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/priority-queue-ties-by-arrival-order.json').write_text(text, encoding='utf-8')
print('written')
