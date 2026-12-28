"""Run with the repository as the working directory."""
import json, pathlib
description = "A release gate checked eight slices at 5% each, and a quarter of the releases that changed nothing got a flag. A worked Python example shares the 5% out."
record = {
  "slug": "hold-each-slice-to-a-stricter-bar-when-you-check-many",
  "title": "Hold each slice to a stricter bar when you check many slices, so that a flag still means something",
  "pageTitle": "Hold each slice to a stricter bar",
  "description": description,
  "summary": "The release gate of Orbit compares a new model with the old one on a test set cut into eight slices, and flags a slice when so many lost questions would have a chance of at most 5% if nothing had changed. Eight checks are eight chances to be wrong: of 10,000 seeded releases that changed nothing, 2,507 had a flagged slice. A worked Python example counts the chance of a slice exactly and holds each slice to 5% divided by the number of slices, which left 289. math.comb in a loop, range with two ends, a pair inside a pair taken apart in a for line, sorted with the get of a dictionary as its key, and a default argument are explained. The price is measured too: a real drop in one slice was found in 4,359 of 10,000 releases where the check by itself found 7,634, and twice the questions brought that back. A rule for the share of false flags, a flag confirmed on a second half, and one check of the whole set are measured beside it. One practice variation takes the slices in turn.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Hold each slice to 5% divided by the number of slices, so that the 5% is for all checks together",
    "math.comb in a loop, and range with two ends",
    "A pair inside a pair taken apart in a for line",
    "sorted with the get of a dictionary as its key",
    "A default argument, and an empty dictionary as false",
    "The slices taken in turn, each held to 5% over the slices still open (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/hold-each-slice-to-a-stricter-bar-when-you-check-many.json').write_text(text, encoding='utf-8')
print('written')
