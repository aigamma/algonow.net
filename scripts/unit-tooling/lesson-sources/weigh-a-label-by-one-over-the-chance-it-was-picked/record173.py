"""Run with the repository as the working directory."""
import json, pathlib
description = "Labels bought mostly for prompts a student is unsure of make it look worse than it is. A worked Python example counts each label for one over its chance."
record = {
  "slug": "weigh-a-label-by-one-over-the-chance-it-was-picked",
  "title": "Weigh a label by one over the chance it was picked, so that labels bought for the hard prompts count as all the traffic",
  "pageTitle": "Weigh a label by one over the chance it was picked",
  "description": description,
  "summary": "Orbit distills a small router from its large assistant and buys the labels of the teacher mostly for the prompts the student is unsure of. When the team counted on the labeled prompts how often the student agrees with the teacher, the student looked worse than it is: the hard prompts are all among the labels, and of the easy ones one in four. A worked Python example counts each label for one over the chance it was picked with, so a prompt picked one time in four stands for four like it. A function that leaves at its first test, a seeded generator handed over as a value, the last part of a row with an index of minus one, and two values returned and taken apart are explained. On seeded traffic of 20,000 prompts whose labels were bought 400 times, the plain share was 8.4 points low on average and low in every draw; the weighted one was right on average and closer in every draw. An even sample, a division by the number of prompts, and smaller chances are measured too. One practice variation tells what labels of unequal weight are worth.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Count a label for one over the chance it was picked with, and refuse a chance that is no chance",
    "A function that leaves at the first test that holds",
    "A generator with a seed, handed over as a value, and a draw below a chance",
    "The last part of a row with an index of minus one",
    "Two values returned and taken apart, and a choice between two values in one line",
    "What labels of unequal weight are worth, as a number of equal labels (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/weigh-a-label-by-one-over-the-chance-it-was-picked.json').write_text(text, encoding='utf-8')
print('written')
