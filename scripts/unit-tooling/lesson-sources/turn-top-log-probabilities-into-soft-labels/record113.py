"""Run with the repository as the working directory."""
import json, pathlib
description = "A teacher's doubt was lost: only one form of each label was counted. A worked Python example adds up the forms among the top tokens and scales them to one."
record = {
  "slug": "turn-top-log-probabilities-into-soft-labels",
  "title": "Turn the teacher's top log probabilities into soft labels, with every form of a label added up",
  "pageTitle": "Soft labels from top log probabilities",
  "description": description,
  "summary": "Orbit distills a ticket classifier from a teacher that answers with one word, and the API hands over the most likely tokens with their log probabilities. What shipped counted a token only when it was exactly a label, so a label that came with a space in front or with a capital lost most of its probability: four of five labels looked certain, and an answer that began with I and Sorry became a certain billing. A worked Python example turns each log probability into a probability with math.exp, adds up the forms of each label, scales the sums to one, and sets an answer aside when the labels hold too little of what is seen. strip and lower, a dictionary added to in place, two values from one function, an animation of the forms adding up, and one practice variation with startswith.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Soft labels from an API's top tokens: add up the forms of a label, then scale",
    "math.exp, to turn a log probability back into a probability",
    "strip and lower before a test with in, which looks for the exact text",
    "A dictionary with a zero for every key, added to in place with +=",
    "Two values from one function, and None beside a number",
    "startswith, and a token that begins two labels counts for neither (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/turn-top-log-probabilities-into-soft-labels.json').write_text(text, encoding='utf-8')
print('written')
