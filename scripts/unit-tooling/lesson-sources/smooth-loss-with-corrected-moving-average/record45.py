import json, pathlib
description = "A loss curve that started at zero seemed to rise for dozens of steps while the loss fell. A worked Python example corrects a moving average for its start."
record = {
  "slug": "smooth-loss-with-corrected-moving-average",
  "title": "Smooth a training loss with a moving average that is right from the first step, so a curve that starts at zero does not look like a loss that rises",
  "pageTitle": "Moving average that is right from step one",
  "description": description,
  "summary": "Orbit's training dashboard smooths the loss with a moving average that starts at 0. So the curve starts near 0 and climbs for dozens of steps while the loss is falling, and an engineer who saw a rising loss halved the learning rate twice. A worked Python example divides the average by the share of it that real losses have filled, which makes it right from the first step. Over the first twelve steps of a run, the loss falls from 2.31 to 1.90; the curve as shipped rises at every step, from 0.23 to 1.49, and the corrected one goes from 2.31 to 2.08. With a beta of 0.9 the curve that starts at 0 is more than 5% too low until step 29, and with 0.99 until step 299. On a simulated run of 600 steps, the corrected curve with a beta of 0.9 is a third as far from the true loss as the raw loss is, and with 0.99 it is further away, because it lags. It uses a running value updated in a loop, enumerate from 1, a power, a chained comparison, a while loop that counts, and floats compared with a tolerance. Its exact output, an animation of both curves, and one practice variation that uses the average to find a spike.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A running value that each step updates from the one before",
    "enumerate from 1, where the step number goes into the arithmetic",
    "A while loop that counts until a condition holds",
    "Comparing floats with a tolerance instead of ==",
    "Comparing a value with the average before it, not the one that includes it (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/smooth-loss-with-corrected-moving-average.json').write_text(text, encoding='utf-8')
print('written')
