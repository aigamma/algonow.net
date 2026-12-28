"""Run with the repository as the working directory."""
import json, pathlib
description = "A gateway retried every failed call and tripled the load on a backend that was down. A worked Python example gives retries a budget that failures use up."
record = {
  "slug": "give-retries-a-budget-that-failures-use-up",
  "title": "Give retries a budget that failures use up, so that an outage is not sent three times the load",
  "pageTitle": "Give retries a budget that failures use up",
  "description": description,
  "summary": "Orbit's gateway tried every failed call to the model backend again, up to three times, so when the backend went down each request was called three times and the load of the retries kept it down. A worked Python example keeps a count of tokens that a failed call takes one from and an answered call gives half of one back to, and sends a retry only while the count is over half of its maximum: for twenty inline requests with an outage of eight, what shipped makes 38 calls and 24 of them into the outage, and the rule 22 and 9, at the price of one retry that would have helped. Numbers with names, min and max to keep a number in a range, a comparison as a result, for with range and break, while True with break, or and not, a tuple for each call, its exact output, an animation of both rows of calls with the budget under them, and one practice variation for requests that the backend refuses. Measured in a seeded backend with a queue.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A budget of tokens for retries: a failure takes one, an answer gives half back",
    "Why retries triple the load exactly when a backend is down",
    "min and max to keep a number in a range",
    "while True with break, and three reasons to stop in one condition",
    "A tuple for each call, appended to a list",
    "Leave out of the budget what is not the backend's trouble (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/give-retries-a-budget-that-failures-use-up.json').write_text(text, encoding='utf-8')
print('written')
