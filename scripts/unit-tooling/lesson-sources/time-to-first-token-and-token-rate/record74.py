"""Run with the repository as the working directory."""
import json, pathlib
description = "An alert on total time fired for long answers and missed late starts. A worked Python example measures time to first token and tokens a second."
record = {
  "slug": "time-to-first-token-and-token-rate",
  "title": "Measure the time to the first token and the token rate, so that an alert follows what a user feels and not the length of the answer",
  "pageTitle": "Time to first token, and tokens per second",
  "description": description,
  "summary": "Orbit's dashboard kept one number for each streamed answer, the time from the request to the last token, and an alert fired above eight seconds. It fired for long answers that streamed well, and it stayed quiet through an incident in which every answer started six seconds late and was short. A worked Python example measures the time to the first token and the tokens a second after the first chunk, each against its own limit, and reports the total without judging it: twelve inline requests with their chunks, the ends of a list, a sum in a loop, None for what cannot be measured, four results from one function, its exact output, an animation of the streams on one axis, and one practice variation for the longest gap between two chunks.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Time to first token and token rate of a streamed answer",
    "The first and the last item of a list, with 0 and -1",
    "None for what cannot be measured, with is None",
    "Four results from one function",
    "Neighbors in a list with range and the place before (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/time-to-first-token-and-token-rate.json').write_text(text, encoding='utf-8')
print('written')
