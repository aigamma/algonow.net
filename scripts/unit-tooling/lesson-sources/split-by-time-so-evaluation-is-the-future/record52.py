"""Run with the repository as the working directory."""
import json, pathlib
description = "A random split graded a ticket router on days it had learned from. A worked Python example splits at a day, so the evaluation set is the future."
record = {
  "slug": "split-by-time-so-evaluation-is-the-future",
  "title": "Split by time, so the evaluation set is the future of the training set, not a random sample of the same days",
  "pageTitle": "Split by time: grade a model on the future",
  "description": description,
  "summary": "Orbit trains a ticket router on the tickets it has and holds some back to grade it. The split that shipped was random, so tickets about one new feature or incident were on both sides, and the router was graded on tickets from before the ones it learned from. A worked Python example splits at a day, so that the evaluation set is the future: twenty inline tickets, date.fromisoformat and comparisons of dates, a function that returns two lists, a seeded shuffle on a copy, its exact output, an animation of both splits, and one practice variation that finds the cutoff day from a share.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "date.fromisoformat, and comparing dates in place of text",
    "A function that returns two lists",
    "random.Random(seed).shuffle on a copy",
    "sorted with a key that is a tuple",
    "A place in a sorted list from a share (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/split-by-time-so-evaluation-is-the-future.json').write_text(text, encoding='utf-8')
print('written')
