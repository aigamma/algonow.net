"""Run with the repository as the working directory."""
import json, pathlib
description = "A model that led on test questions written by the team failed when users asked in their own words. A worked Python example scores every wording."
record = {
  "slug": "score-a-question-over-every-wording-of-it",
  "title": "Score a question over every wording of it, so that one lucky phrasing does not count as knowing",
  "pageTitle": "Score a question over every wording of it",
  "description": description,
  "summary": "Orbit grades its assistant on test questions before a release. Every question had been written once, by the team, and the model that answered more of them shipped. Then users asked the same things in their own words, and it failed where the test said it knew the answer. A worked Python example asks each question in several wordings, scores a model over all of them, and counts a question as held only when every wording is answered. A dictionary taken apart with items, sum and all over a row, enumerate with a start, zip with a star, and max with a key are explained. On a seeded test set of 400 questions in five wordings, the model that shipped was ahead by 42 questions on the wording of the team and behind by 281 of 2,000 answers over all wordings, and it held 97 questions where the other held 239. More questions in the wording of the team, one wording of a user for each question, and the wordings of users alone are measured too. One practice variation names the questions that depend on the wording.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Score a model over every wording of a question, and count a question as held only when all are answered",
    "A dictionary taken apart with items, and an index of zero",
    "sum and all over a row, and enumerate with a start",
    "zip with a star and strict, to turn rows into columns",
    "max with a key, and a share written in percent in an f-string",
    "The questions that are answered in some wordings and not in others (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
assert 900 <= len(record["summary"]) <= 1050, len(record["summary"])
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-a-question-over-every-wording-of-it.json').write_text(text, encoding='utf-8')
print('written')
