"""Run with the repository as the working directory."""
import json, pathlib
description = "An export wrote -1 for no rating, the mean counted it, and answers that raters liked were dropped. A worked Python example turns it into None first."
record = {
  "slug": "treat-a-sentinel-as-missing-not-as-a-number",
  "title": "Treat a sentinel as missing: turn the value that stands for no rating into None before the mean is taken",
  "pageTitle": "A sentinel is missing, not a number",
  "description": description,
  "summary": "Orbit keeps an answer for its next fine-tune when its mean rating is 4 stars or more. The export writes -1 where a user gave no rating, and the script that shipped took the mean of each list as exported: every -1 counted as a rating, and answers that every rater liked were dropped. A worked Python example turns the sentinel into None before any number is computed and takes the mean over the ratings that are present, with their count: six inline answers, a dictionary of lists, None with is None and is not None, a function that returns a pair, not on an empty list, and before a comparison so that None is never compared, a conditional expression, its exact output, an animation of both means for every answer, and one practice variation for a second sentinel from another source.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A sentinel, a value that stands for no value, turned into None before any number is computed",
    "None, is None, and is not None",
    "A function that returns a pair: the mean and the count of what was present",
    "and before a comparison, so that None is never compared with a number",
    "A dictionary of lists, with items",
    "A set of sentinels, tested with in (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/treat-a-sentinel-as-missing-not-as-a-number.json').write_text(text, encoding='utf-8')
print('written')
