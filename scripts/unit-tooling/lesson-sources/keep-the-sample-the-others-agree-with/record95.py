"""Run with the repository as the working directory."""
import json, pathlib
description = "The first of three teacher samples was kept, also when it had gone off. A worked Python example keeps the sample that the other samples agree with."
record = {
  "slug": "keep-the-sample-the-others-agree-with",
  "title": "Keep the teacher sample that the other samples agree with, and not the first one",
  "pageTitle": "Keep the sample the others agree with",
  "description": description,
  "summary": "Orbit distills a support model and asks the teacher three times for each prompt. The job that shipped kept the first sample as the target, also when that sample had gone off: an answer to another question, or a refusal. A worked Python example scores each sample by the words it shares with the other two and keeps the one that the others agree with most: four inline prompts, sets of words with the words in common and all words, a mean in a nested loop, a maximum with room for a rounding error, a dictionary of marks read with get, a function handed over as a value, its exact output, an animation of the agreement of every sample, and one practice variation in which samples with different numbers do not agree.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Choosing among several samples by how much they agree with each other",
    "Sets of words: & for the words in common, | for all words",
    "A mean in a nested loop with enumerate",
    "A maximum with room for a rounding error, so that equal means equal",
    "A dictionary of marks read with get",
    "One more question before a comparison (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-the-sample-the-others-agree-with.json').write_text(text, encoding='utf-8')
print('written')
