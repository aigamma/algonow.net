"""Run with the repository as the working directory."""
import json, pathlib
description = "An average of every checkpoint came out worse than the last one. A worked Python example averages only the checkpoints since the loss settled."
record = {
  "slug": "average-the-checkpoints-since-the-loss-settled",
  "title": "Average the checkpoints since the loss settled, not every checkpoint on disk",
  "pageTitle": "Average the checkpoints since the loss settled",
  "description": description,
  "summary": "Orbit fine-tunes a small classifier and saves a checkpoint every twenty steps. The steps are noisy, so the last checkpoints wander around the best weights. Someone averaged every checkpoint in the folder, the average came out worse than the last checkpoint, and the idea was dropped: the first checkpoints, saved while the loss was still falling, had pulled the average back toward the start. A worked Python example averages only the checkpoints since the loss settled, number by number: of twelve checkpoints, the average of all has a loss of 0.429, the last one 0.343, and the average of the last eight 0.323, lower than every single one. zip with a star for the columns of a list of lists, strict=True, a while loop that walks to a place, try and except, an animation of the run in the plane of its two weights, and one practice variation that keeps the average up to date with a mean and a count.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "An average of checkpoints, number by number, and only of one run",
    "Finding where the loss settled: the first loss within a share of the lowest",
    "zip with a star for the columns of a list of lists, and strict=True for unequal lengths",
    "A while loop that walks to a place, and a slice from that place to the end",
    "Evaluating an average like any checkpoint before it ships",
    "A mean kept up to date with a count, in place of a list of everything (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/average-the-checkpoints-since-the-loss-settled.json').write_text(text, encoding='utf-8')
print('written')
