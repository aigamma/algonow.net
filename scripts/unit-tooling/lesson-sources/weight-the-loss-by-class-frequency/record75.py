"""Run with the repository as the working directory."""
import json, pathlib
description = "The checkpoint with the lowest loss flagged nothing, because one ticket in ten needs a person. A worked Python example weights the loss by class."
record = {
  "slug": "weight-the-loss-by-class-frequency",
  "title": "Weight the loss by the frequency of each class, so that a rare class that matters is not outvoted by a common one",
  "pageTitle": "Weight the loss by class frequency",
  "description": description,
  "summary": "Orbit fine-tunes a classifier that says whether a support ticket needs a person, and one ticket in ten does. The run kept the checkpoint with the lowest evaluation loss, and that checkpoint flags nothing: a chance near one in ten for every ticket is a low loss on the many and a high loss on only two. A worked Python example gives each class a weight by the inverse of its frequency and takes the weighted mean of the losses, which then keeps the checkpoint that finds the tickets: twenty inline tickets and two checkpoints, math.log, counting with get, zip, two sums and a division, min with a key, its exact output, an animation of the loss as bars of two parts, and one practice variation that raises the weights to a power.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Class weights by inverse frequency, and a weighted mean loss",
    "Cross entropy by hand with math.log",
    "Counting with get, and one dictionary built from another",
    "zip over two lists, and min with a key",
    "A weight raised to a power with two stars (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/weight-the-loss-by-class-frequency.json').write_text(text, encoding='utf-8')
print('written')
