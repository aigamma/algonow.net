"""Run with the repository as the working directory."""
import json, pathlib
description = "A model that answered five questions of twelve topped the table with 100%. A worked Python example reports coverage beside accuracy, and correct of all."
record = {
  "slug": "coverage-beside-accuracy-when-a-model-abstains",
  "title": "Score a model that may abstain with coverage beside accuracy, so the one that answers least does not top the table",
  "pageTitle": "Coverage beside accuracy when a model abstains",
  "description": description,
  "summary": "Orbit compares two models on the same support questions, and one of them may say that it does not know. The evaluation that shipped divided the correct answers by the questions that were answered, so a model that answered five questions of twelve topped the table with 100%. A worked Python example reports coverage beside accuracy, and the correct answers of all questions: twelve inline questions, None and is None, zip over two lists, a dictionary as a result, its exact output, an animation of both scores, and one practice variation that takes a penalty for a wrong answer.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "None for a missing answer, and is None to ask for it",
    "zip over two lists, and why their lengths are checked first",
    "if with elif and else for three outcomes",
    "A value chosen by a condition, to keep from dividing by zero",
    "A score with a penalty for a wrong answer (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/coverage-beside-accuracy-when-a-model-abstains.json').write_text(text, encoding='utf-8')
print('written')
