"""Run with the repository as the working directory."""
import json, pathlib
description = "A sweep of six learning rates put five of them where the loss blows up. A worked Python example takes equal steps in the power of ten."
record = {
  "slug": "search-the-learning-rate-on-a-log-grid",
  "title": "Search the learning rate on a log grid, so that every power of ten gets a trial",
  "pageTitle": "Search the learning rate on a log grid",
  "description": description,
  "summary": "Before a long fine-tune, Orbit tries six learning rates for twenty steps each, between 0.00001 and 1. The sweep that shipped put them equal steps apart: five landed between 0.2 and 1, where the loss blows up, and the best of the six was the lowest rate of all, a thousand times too low, with a loss of 48.54 where it starts at 50.50. A worked Python example takes equal steps in the power of ten, so that each rate is the one before it times the same factor and every power of ten gets a trial: the best loss is 0.33, at 0.01. math.log10 and ten to a power, a place that runs from 0 to 1, a loop that repeats a step of gradient descent, .0e and a width in an f-string for a small table, min and index, its exact output, an animation of both sweeps on an axis of powers of ten, and one practice variation that draws the rates at random. Measured on 200 seeded fits: the loss fell to a tenth of its start in 81 problems as shipped, and in 198 with the rule.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A learning rate is searched over powers of ten: equal steps in the power, and not in the rate",
    "math.log10 and ten to a power, and a place that runs from 0 to 1",
    "A loop that repeats one step of gradient descent",
    ".0e and a width in an f-string, for a table without a library",
    "min and index: the lowest loss and the place of its rate",
    "A rate drawn at random by drawing its power of ten, with a generator that is passed in (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/search-the-learning-rate-on-a-log-grid.json').write_text(text, encoding='utf-8')
print('written')
