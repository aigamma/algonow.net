"""Run with the repository as the working directory."""
import json, pathlib
description = "Weight decay added to the gradient was scaled down with it, eighteen times more for one weight. A worked Python example takes it from the weight itself."
record = {
  "slug": "take-weight-decay-out-of-the-gradient",
  "title": "Take weight decay out of the gradient, so that every weight loses the same share at every step",
  "pageTitle": "Take weight decay out of the gradient",
  "description": description,
  "summary": "Orbit fine-tunes with an optimizer that divides every step by the size of the recent gradients, and the training script added the weight decay to the gradient. So the decay was divided too: in a hundred steps it took 0.05 from a weight with large gradients and 0.86 from one with small gradients, under one setting. A worked Python example takes the decay from the weight itself, beside the step for the gradient, so that both weights lose the same share: the step of the optimizer by hand with its two averages, a dictionary that a function brings up to date, a power and a root, step functions handed over as values, its exact output, an animation of the weights over a hundred steps, and one practice variation that pulls a weight toward its starting value.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Weight decay applied to the weight, and not through the gradient",
    "One step of an adaptive optimizer by hand",
    "A dictionary that a function brings up to date",
    "Functions of one shape handed over as values",
    "A decay toward the starting value of a weight (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/take-weight-decay-out-of-the-gradient.json').write_text(text, encoding='utf-8')
print('written')
