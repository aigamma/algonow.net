"""Run with the repository as the working directory."""
import json, pathlib
description = "A new model lost on gold labels that the old model had proposed. A worked Python example has a person check the cases where the two models differ."
record = {
  "slug": "check-the-gold-labels-where-two-models-differ",
  "title": "Check the gold labels where two models differ, before you compare them on labels that one of them helped to make",
  "pageTitle": "Check the gold labels where two models differ",
  "description": description,
  "summary": "Orbit compares a new ticket model with the old one on a test set whose gold labels the old model had proposed and a person kept or changed in a hurry, so some gold labels are copies of the old model's mistakes: the old model scored 11 of 12 and the new one 9, and the new model was about to be rejected. A worked Python example lists the cases where the two models give different answers, since only those can change which model wins, has a person check the gold label of each, corrects a copy of the labels, and scores again: four inline cases are checked, two labels change, and the scores become 9 and 11. A table of tuples taken apart in the for line, four dictionaries filled in one loop, a loop over a dictionary, a copy with dict, two results from one function, its exact output, an animation of the twelve cases, and one practice variation that also samples the cases on which the models agree. Measured on 2,000 seeded cases, where the difference after the check is the true one.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Check gold labels on the cases where two models give different answers",
    "Why only those cases can change which model wins",
    "A table of tuples taken apart into dictionaries in one loop",
    "A copy of a dictionary with dict, so the given labels stay",
    "Two results from one function: corrected labels and what changed",
    "Every third item with a count and % (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/check-the-gold-labels-where-two-models-differ.json').write_text(text, encoding='utf-8')
print('written')
