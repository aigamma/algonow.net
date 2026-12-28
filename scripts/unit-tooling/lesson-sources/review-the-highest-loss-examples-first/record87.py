"""Run with the repository as the working directory."""
import json, pathlib
description = "A spot check of the first rows found one of three wrong labels. A worked Python example reviews the examples with the highest loss first."
record = {
  "slug": "review-the-highest-loss-examples-first",
  "title": "Review the examples with the highest loss first, so that a short review finds the wrong labels",
  "pageTitle": "Review the highest-loss examples first",
  "description": description,
  "summary": "Orbit is about to fine-tune a model on labeled messages, some labels are wrong, and there is time to review only a few examples. A spot check of the first rows found one wrong label, and the run went ahead with the others still in the set. A worked Python example asks a checkpoint that has not seen the examples how probable it finds each label, and reviews the examples with the highest loss first: twelve inline examples, math.log with a floor, a set and the word in, enumerate from one, a sort key of two parts, a slice for the first few, its exact output, an animation of the same examples in the order of the file and sorted by loss, and one practice variation in which the list also shows what the model would have said.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The loss of each example as a review order: the highest first",
    "math.log, with a floor for a probability of 0",
    "A sort key of two parts, with a minus sign for highest first",
    "A set and the word in",
    "enumerate from one, with a pair taken apart in the for line",
    "max over a dictionary with a key (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/review-the-highest-loss-examples-first.json').write_text(text, encoding='utf-8')
print('written')
