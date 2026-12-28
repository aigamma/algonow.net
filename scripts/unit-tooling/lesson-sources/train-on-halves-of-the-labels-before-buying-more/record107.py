"""Run with the repository as the working directory."""
import json, pathlib
description = "Two single runs said that more labels would not help. A worked Python example trains on every half and quarter of the labels and reads each doubling."
record = {
  "slug": "train-on-halves-of-the-labels-before-buying-more",
  "title": "Train on halves of the labels before buying more, to see what the last doubling bought",
  "pageTitle": "Train on halves before buying more",
  "description": description,
  "summary": "Orbit bought 3,200 teacher labels, and the plan to buy as many again was dropped: the student with all labels scored 0.6 points over the student of the first half, and one run is one draw. A worked Python example trains the student on every equal part of the labels that are there, takes the mean of each size as one point of a learning curve, and reads what each doubling gained: 1.6 points for the last one, so the answer is to buy. Fifteen real runs of a small student as a dictionary of lists, a cut with a range step and a slice, sorted keys, zip of a list with its own tail, sum, len, min and max, a sign in a format, its exact output, an animation of the curve, and one practice variation that finds how many labels were enough.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A learning curve from the labels that are there: train on equal parts",
    "The gain of each doubling, from the mean of every run of a size",
    "zip of a list with its own tail, for each item and the next one",
    "A cut into equal parts with a range step and a slice",
    "sorted on a dictionary, and indexes from the end",
    "A loop that returns at the first match, and None after it (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/train-on-halves-of-the-labels-before-buying-more.json').write_text(text, encoding='utf-8')
print('written')
