"""Run with the repository as the working directory."""
import json, pathlib
description = "The shortest teacher sample kept winning, because a total log probability falls with every token. A worked Python example compares per token."
record = {
  "slug": "compare-teacher-samples-by-log-probability-per-token",
  "title": "Compare teacher samples by log probability per token, so that a short text does not win by its length",
  "pageTitle": "Compare samples by log probability per token",
  "description": description,
  "summary": "Orbit distills a model that writes replies to support tickets. For each ticket the teacher writes three samples, and the one that the teacher found most likely is kept as the target for the student. The job that shipped compared the samples by their total log probability, which falls with every token: for two of three tickets a sample of two tokens won, Thanks. and Sorry. A worked Python example compares the samples by their log probability per token, the total divided by the number of tokens, and never keeps a sample with no tokens. A tuple taken apart, sum and len, -math.inf, max and min with a function as the key, a function passed by its name, zip with strict, a width in an f-string, math.exp, its exact output, an animation with a column for every token, and one practice variation that leaves out samples that are too short. Measured on 2,000 seeded tickets: by the total the shortest sample was kept 1,679 times, and an answer in 891 of 1,870 tickets; per token, in 1,273.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A total log probability falls with every token: samples of different lengths are compared per token",
    "A tuple taken apart, and sum and len of a list",
    "max and min with a function as the key, and a function passed by its name",
    "-math.inf for a score that never wins, and not for an empty list",
    "A width and decimals in an f-string, and math.exp for the probability of a typical token",
    "A new list of the items that pass a test, and all items when none does (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/compare-teacher-samples-by-log-probability-per-token.json').write_text(text, encoding='utf-8')
print('written')
