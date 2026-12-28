"""Run with the repository as the working directory."""
import json, pathlib
description = "Five of twelve test questions were also in the training data. A worked Python example scores seen and unseen test questions apart: 100% and 57%."
record = {
  "slug": "score-seen-and-unseen-test-questions-apart",
  "title": "Score the test questions that the model has seen apart from the ones it has not, so that a memorized answer does not count as skill",
  "pageTitle": "Score seen and unseen test questions apart",
  "description": description,
  "summary": "Orbit fine-tuned a support model and scored it on twelve test questions: nine right, 75%. Then somebody noticed that five of the twelve questions are also in the training data, two of them with other capitals or spacing, and a model can repeat an answer it has seen without any skill. A worked Python example turns each question into a key, splits the test questions into the ones that are in the training data and the ones that are not, and scores the two apart: inline questions, casefold, questions to single signs, join and split for single spaces, a set for looking up, two lists from one loop, a percent format, its exact output, an animation of the questions and the three scores, and one practice variation for a question that is worded a little differently.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Scores for seen and unseen test questions, each with its number of questions",
    "A key for a text: casefold, isalnum and isspace, join and split",
    "A set for looking up",
    "Two lists from one loop, returned together",
    "An empty list as a condition, so that nothing is divided by 0",
    "Sets of words with & and | (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-seen-and-unseen-test-questions-apart.json').write_text(text, encoding='utf-8')
print('written')
