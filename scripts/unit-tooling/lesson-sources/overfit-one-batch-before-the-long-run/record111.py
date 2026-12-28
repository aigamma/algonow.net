"""Run with the repository as the working directory."""
import json, pathlib
description = "A fine-tune ran six hours with a loss that never moved. A worked Python example trains on one batch first and stops a loop that cannot learn it."
record = {
  "slug": "overfit-one-batch-before-the-long-run",
  "title": "Overfit one batch before the long run, so that a training loop that cannot learn is found in a moment",
  "pageTitle": "Overfit one batch before the long run",
  "description": description,
  "summary": "Orbit fine-tuned a small classifier for six hours, and the loss was 0.693 at the first step and at the last: the step that shipped gave each new weight to the name of a loop, which changes nothing in the list of weights. A worked Python example trains the same loop on one batch of eight examples alone, looks at the loss on that batch, and stops a loop whose loss does not fall under a bar: 0.693 after 300 steps as shipped, and 0.041 repaired. A model of three weights with its chance, loss, and slopes written out, a branch that cannot overflow, a floor before a log, the name of a loop against a place in a list, append to a new list, a function handed over as a value, its exact output, an animation of both loss curves, and one practice variation that counts the steps a loop needs.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Overfitting one batch as a check: can this loop learn at all",
    "The name of a loop is not a place in the list: the step that changes nothing",
    "A training step by hand: a chance, a loss, slopes, and new weights",
    "math.exp in a branch that cannot overflow, and a floor before math.log",
    "A function handed over as a value, so that one check runs either step",
    "A return at the first step under a bar, and None after the loop (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/overfit-one-batch-before-the-long-run.json').write_text(text, encoding='utf-8')
print('written')
