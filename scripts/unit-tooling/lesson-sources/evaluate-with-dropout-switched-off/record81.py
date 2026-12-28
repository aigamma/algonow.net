"""Run with the repository as the working directory."""
import json, pathlib
description = "One checkpoint scored 7, 8, and 6 of 10 in three validations: dropout was on. A worked Python example switches the model to evaluation mode first."
record = {
  "slug": "evaluate-with-dropout-switched-off",
  "title": "Evaluate with dropout switched off, so that one checkpoint gets one score",
  "pageTitle": "Evaluate with dropout switched off",
  "description": description,
  "summary": "Orbit validates every checkpoint of a fine-tune and keeps the best one. The validation script scored one checkpoint three times and got 7, 8, and 6 of 10 examples right, where the exported model got 9: the script never switched the model to evaluation mode, so dropout was still switching off half of the inputs of the last layer. A worked Python example switches the model to evaluation mode before it scores it, and shows what dropout does in each mode: a model as an inline dictionary and ten examples, a flag, a function that changes the dictionary it is handed, a seeded generator, the division that keeps the size, its exact output, an animation of four validations of one checkpoint, and one practice variation that puts the mode back with try and finally.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Training mode and evaluation mode: dropout on, and dropout off",
    "A flag in a dictionary that a function changes for its caller",
    "A seeded generator, and a chance as a comparison",
    "The division that keeps the size of the inputs",
    "try and finally to put a mode back (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/evaluate-with-dropout-switched-off.json').write_text(text, encoding='utf-8')
print('written')
