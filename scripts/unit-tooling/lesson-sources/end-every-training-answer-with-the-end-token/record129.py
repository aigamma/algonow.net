"""Run with the repository as the working directory."""
import json, pathlib
description = "A fine-tuned model never stopped: no training answer said where it ends. A worked Python example ends every row with the end token and checks it."
record = {
  "slug": "end-every-training-answer-with-the-end-token",
  "title": "End every training answer with the end token, so that the model learns to stop",
  "pageTitle": "End every training answer with the end token",
  "description": description,
  "summary": "Orbit fine-tuned its assistant on answers from the support team, and the fine-tuned model answered and then went on, until the limit on the length of a reply cut it off. The script that prepared the data had written every answer as its words and nothing after them, so the model never saw an answer end. A worked Python example writes the end token after every answer and checks the set before training; a table of which token follows which, made from six inline answers, shows the difference: as shipped none of five replies stops by itself, and with the rule all five do, after 5 to 9 tokens. A list plus a list, the last item of a list, zip of a list with itself one place on, a dictionary of dictionaries with get, raise ValueError, try and except, its exact output, an animation of the rows and a reply, and one practice variation for conversations of several turns.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Training rows that end with the end token, and a check that refuses a set in which one does not",
    "A list plus a list, and the last item of a list",
    "zip of a list with itself, one place on, for every token with the one before it",
    "A dictionary of dictionaries that is made as it is needed, with get to count",
    "raise ValueError, and try and except to show what a check says",
    "An end token after every answer of a conversation (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/end-every-training-answer-with-the-end-token.json').write_text(text, encoding='utf-8')
print('written')
