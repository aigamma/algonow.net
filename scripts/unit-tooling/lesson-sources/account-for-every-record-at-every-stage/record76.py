"""Run with the repository as the working directory."""
import json, pathlib
description = "A pipeline printed one count, and a join dropped a whole product without a word. A worked Python example keeps a ledger of every stage that must add up."
record = {
  "slug": "account-for-every-record-at-every-stage",
  "title": "Account for every record at every stage, so that a pipeline cannot lose data without saying where and why",
  "pageTitle": "Account for every record at every stage",
  "description": description,
  "summary": "Orbit's nightly pipeline turns tickets into training examples in four stages and printed one line: the number of examples written. For three weeks that number was lower and nobody saw it, because a change in the label export had left every ticket of the billing product without a label, and the join dropped them without a word. A worked Python example makes every stage return what it drops with a reason, keeps a ledger that has to add up, and counts the drops by reason and product: 24 inline tickets, two lists built in one loop, functions as values in a list of stages, a dictionary inside a dictionary, its exact output, an animation of the tickets through the stages, and one practice variation for a stage that replaces records without saying so.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A ledger of in, kept, and dropped for every stage",
    "Two lists built in one loop, and pairs of a record and a reason",
    "Functions as values in a list of stages",
    "A dictionary inside a dictionary with setdefault",
    "get on a dictionary, and a record that is replaced (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/account-for-every-record-at-every-stage.json').write_text(text, encoding='utf-8')
print('written')
