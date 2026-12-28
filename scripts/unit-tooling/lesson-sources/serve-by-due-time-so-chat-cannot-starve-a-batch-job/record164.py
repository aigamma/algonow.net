"""Run with the repository as the working directory."""
import json, pathlib
description = "Chat kept one model slot busy and a batch job waited without end. A worked Python example serves the request that is due first."
record = {
  "slug": "serve-by-due-time-so-chat-cannot-starve-a-batch-job",
  "title": "Serve the request that is due first, so that chat traffic cannot make a batch job wait without end",
  "pageTitle": "Serve by due time, so chat cannot starve batch",
  "description": description,
  "summary": "Orbit's model gateway has one model slot and serves chat before embedding jobs, and those before batch jobs. When chat comes as fast as the slot can serve it, a batch job waits for as long as chat keeps coming, since the kind alone decides. A worked Python example gives every kind a patience in seconds, makes a request due at the second it comes plus that patience, and serves the request that is due first. A heap of tuples of three, a function handed over as a value, zip over the neighbors of a list, while with or and a list as a condition, and a dictionary that keeps the order of its keys are explained. In a seeded hour of 2,570 requests a batch job waited 429.3 s as shipped and 230.8 s at most with the rule, while chat stayed as it was. A shorter patience, the order of arrival, a turn in ten for the oldest request, and a heavier burst in which chat pays are measured beside it. One practice variation lets a request carry a patience of its own.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Serve by due time: the second a request comes plus the patience of its kind, so that a wait has a limit",
    "heappush and heappop on a tuple of three, with the place of arrival between the key and the request",
    "A function handed over as a value: the key is the whole policy",
    "zip over the neighbors of a list, and while with or and a list as a condition",
    "A dictionary that keeps the order in which its keys went in",
    "get with a default for a patience on the request, where or would lose a 0 (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/serve-by-due-time-so-chat-cannot-starve-a-batch-job.json').write_text(text, encoding='utf-8')
print('written')
