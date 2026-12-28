"""Run with the repository as the working directory."""
import json, pathlib
description = "Model A was right more often and shipped, with mistakes three times as dear. A worked Python example counts each kind of mistake and gives it a cost."
record = {
  "slug": "score-mistakes-by-what-they-cost",
  "title": "Score mistakes by what they cost, so that the model with more right answers does not win with the dearer mistakes",
  "pageTitle": "Score mistakes by what they cost",
  "description": description,
  "summary": "Orbit routes tickets to three queues, and two models were compared on 20 tickets. Model A was right for 18 and model B for 17, so A shipped; but both mistakes of A are outages filed as questions, which wait an hour, and the mistakes of B are small ones. A worked Python example counts every pair of a true and a chosen queue, gives each kind of mistake its cost in minutes, and compares the models by what their mistakes cost: twenty inline tickets, a tuple as a dictionary key, zip for the pairs, counting with get, a lookup that fails on purpose for a mistake without a cost, max and min over a dictionary with a key, its exact output, an animation of the two tables and their costs, and one practice variation in which the costs decide which queue is chosen.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A cost for each kind of mistake, beside the count of right answers",
    "A tuple as a dictionary key, and zip for the pairs",
    "A lookup that fails on purpose, where get would hide a gap",
    "max and min over a dictionary with a key",
    "The expected cost of a decision (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-mistakes-by-what-they-cost.json').write_text(text, encoding='utf-8')
print('written')
