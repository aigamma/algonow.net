"""Run with the repository as the working directory."""
import json, pathlib
description = "The loss turned NaN at step seven, and the check for a loss over ten never fired. A worked Python example asks first whether the loss is a finite number."
record = {
  "slug": "stop-the-run-on-a-loss-that-is-not-a-number",
  "title": "Stop the run on a loss that is not a number, which no limit on the loss can catch",
  "pageTitle": "Stop the run on a loss that is not a number",
  "description": description,
  "summary": "Orbit's fine-tuning loop stops when the loss is over ten. At step seven a bad batch made the loss NaN, the float that stands for not a number; no comparison with NaN is true, so the check never fired, and the run burned its hours on weights that were lost. A worked Python example asks first whether the loss is a finite number: twelve inline losses, float of nan, comparisons that are all false, math.isfinite, not and or in one condition, enumerate that counts from one, None for nothing found, a function handed over as a value, its exact output, an animation of both checks on a number line and step by step, and one practice variation that finds the lowest loss among the finite ones, where min keeps a NaN.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Asking whether a loss is a finite number before it is compared with a limit",
    "float(\"nan\"), and why every comparison with it is false",
    "math.isfinite, with not and or in one condition",
    "enumerate with start=1, and None for nothing found",
    "A function handed over as a value",
    "The lowest value among the finite ones, where min keeps a NaN (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/stop-the-run-on-a-loss-that-is-not-a-number.json').write_text(text, encoding='utf-8')
print('written')
