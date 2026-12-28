import json, pathlib
description = "A merge in which the later dictionary wins let a teacher's labels replace the ones that people had corrected. A worked Python example ranks gold first."
record = {
  "slug": "gold-labels-win-over-teacher-labels",
  "title": "Merge gold labels and teacher labels so that the gold label wins, so a teacher's mistake does not replace a correction that a person made",
  "pageTitle": "Gold labels win over teacher labels",
  "description": description,
  "summary": "Orbit trains a small model to sort support tickets on labels that a large teacher model wrote, and support leads had labeled some tickets by hand, mostly where the teacher is weak. The two sets were merged with {**gold, **teacher}, in which the later dictionary wins, so the teacher's label replaced the human one wherever both existed. A worked Python example merges with the gold label first in rank, keeps the source of every label, and lists where the two disagree. For ten teacher labels and five gold ones, the table as shipped holds 3 of the 5 gold labels and the rule holds all 5, and the two sources disagree on 2 of the 4 tickets that both labeled. In a simulated run of 10,000 tickets with 805 checked by hand, the shipped merge throws away 124 corrections: 984 labels in its table are wrong, against 860 with the rule. It uses dictionary unpacking with two stars and what it does with a key that is in both, a loop over items, tuples as values, in on a dictionary, dict.get with a default, and sorted keys. Its exact output, an animation of both merges, and one practice variation that keeps the tickets held out for evaluation out of the table.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Merging two dictionaries, and which value a key in both gets",
    "A loop over items that writes into a new dictionary",
    "Tuples as values: a label with its source",
    "in on a dictionary, and dict.get with a default",
    "Leaving chosen keys out with a set (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/gold-labels-win-over-teacher-labels.json').write_text(text, encoding='utf-8')
print('written')
