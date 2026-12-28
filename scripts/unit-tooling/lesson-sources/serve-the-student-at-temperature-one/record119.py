"""Run with the repository as the working directory."""
import json, pathlib
description = "A distilled student was served at its training temperature of 4 and was never sure enough to answer alone. A worked Python example serves it at 1."
record = {
  "slug": "serve-the-student-at-temperature-one",
  "title": "Serve the distilled student at a temperature of one, not at the temperature it was trained with",
  "pageTitle": "Serve the student at a temperature of one",
  "description": description,
  "summary": "Orbit's distilled student answers a support ticket alone when it is at least 0.90 sure of its label, and asks the large model otherwise. Distillation divides the scores by a temperature of 4 before the softmax, and the serving code used the same function, temperature and all. The labels did not change, so accuracy showed nothing; but no ticket was ever 0.90 sure, and every ticket went to the large model. A worked Python example serves the student with a plain softmax: of six tickets none is answered alone as shipped, where the highest confidence is 0.66, and three are with the rule, with the same six labels. A parameter with a default, max before exp so that large scores do not overflow, three values from one function, True counted as one, an animation of the shares of one ticket and of six, and one practice variation that makes the temperature an argument that has to be named.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A plain softmax at serving: the temperature of a distillation belongs to training",
    "Watching the share of requests that pass a threshold, since the labels do not show the mistake",
    "A parameter with a default, left out, handed over by its place, or by its name",
    "max before exp: the largest score taken off first, so that nothing overflows",
    "Three values from one function, and True counted as one",
    "A parameter after a star, which has to be handed over by its name (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/serve-the-student-at-temperature-one.json').write_text(text, encoding='utf-8')
print('written')
