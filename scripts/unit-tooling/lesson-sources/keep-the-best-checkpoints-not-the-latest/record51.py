"""Run with the repository as the working directory."""
import json, pathlib
description = "A job kept its three latest checkpoints and deleted the best one. A worked Python example keeps the lowest evaluation losses and the latest checkpoint."
record = {
  "slug": "keep-the-best-checkpoints-not-the-latest",
  "title": "Keep the checkpoints with the lowest evaluation loss, not the latest ones, so the best model of a run is not deleted",
  "pageTitle": "Keep the best checkpoints, not the latest",
  "description": description,
  "summary": "Orbit's fine-tuning job saves a checkpoint after every evaluation and deletes old ones to save disk. The rule that shipped kept the three latest, so once the evaluation loss turned and rose, the best checkpoint of the run was deleted. A worked Python example keeps the checkpoints with the lowest evaluation loss and the latest one for resuming: ten inline checkpoints, slices from the end and the front of a list, sorted with a key that is a tuple, a set, its exact output, an animation of the run and of both disks, and one practice variation that leaves out a loss that is not a number.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Slices from the end and from the front of a list",
    "sorted with a key that is a tuple",
    "A set for values that count once",
    "A function passed as an argument",
    "math.isnan for a loss that is not a number (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-the-best-checkpoints-not-the-latest.json').write_text(text, encoding='utf-8')
print('written')
