"""Run with the repository as the working directory."""
import json, pathlib
description = "A report by accuracy alone picked a model at three times the cost for 0.4 points. A worked Python example keeps what no other configuration beats."
record = {
  "slug": "pareto-front-of-accuracy-and-cost",
  "title": "Keep the configurations that no other one beats on accuracy and cost, and choose the cheapest that is accurate enough",
  "pageTitle": "The front of accuracy and cost",
  "description": description,
  "summary": "Orbit evaluated eight configurations of its support assistant, each with an accuracy and a cost for a thousand requests. The report that shipped listed them by accuracy, and the team took the first one: 0.4 points above the next, at more than three times its cost, while two of the eight were worse than another one on both counts. A worked Python example keeps the configurations that no other one beats and picks the cheapest of them that is accurate enough: eight inline configurations, and and or, a loop inside a loop, pairs compared from the left, None as an answer, its exact output, an animation of the front, and one practice variation that counts the seconds of a reply as well.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "The front of two counts: what no other one beats",
    "and for no worse on both, or for better on one",
    "A loop inside a loop over a list of dictionaries",
    "Pairs of numbers compared from the left",
    "A third count in the same test (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/pareto-front-of-accuracy-and-cost.json').write_text(text, encoding='utf-8')
print('written')
