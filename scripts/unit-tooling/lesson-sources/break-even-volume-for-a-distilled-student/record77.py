"""Run with the repository as the working directory."""
import json, pathlib
description = "A student model was thirty times cheaper for a request, and the project still took five years to pay back. A worked Python example finds the break-even."
record = {
  "slug": "break-even-volume-for-a-distilled-student",
  "title": "Work out the break-even volume of a distilled student, so that a cheaper request is not mistaken for a project that pays",
  "pageTitle": "Break-even volume for a distilled student",
  "description": description,
  "summary": "Orbit pays a large model for every ticket that it classifies, and a proposal to distill a small student compared two prices: the student costs a thirtieth of the teacher for each request, so it pays for itself. It left out what the project costs once, and the requests that the student still hands to the teacher. A worked Python example works out the saving of one request, the volume at which the project is repaid, and the months that takes: more than five years for one feature, five weeks for another, and never for a third. Inline prices, units in one place, a guard before a division, None for no answer, formats for money, its exact output, an animation of two bills over time, and one practice variation for a server with a fixed monthly cost.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Break-even volume: a one-time cost over the saving of a request",
    "Prices for a million tokens turned into the cost of a request",
    "A guard before a division, and None for no answer",
    "Formats for money, with commas and two decimals",
    "A fixed monthly cost in the sum (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/break-even-volume-for-a-distilled-student.json').write_text(text, encoding='utf-8')
print('written')
