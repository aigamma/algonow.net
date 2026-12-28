"""Run with the repository as the working directory."""
import json, pathlib
description = "A training set joined every ticket with the customer table of today. A worked Python example takes the last change from before the day of each ticket."
record = {
  "slug": "join-each-example-with-the-value-it-had-then",
  "title": "Join each example with the value it had then, so that a result of the label does not come back as an input",
  "pageTitle": "Join each example with the value it had then",
  "description": description,
  "summary": "Orbit built a training set by joining every ticket with the customer table as it is today, but support moves a customer to the priority tier after an escalation, so the tier of today is partly a result of what the model is asked to predict. A worked Python example keeps the history of the tier and gives every ticket the last change from before its day, and None when there is no earlier one: of eleven inline tickets, 1 of 4 standard tickets escalated as shipped and 4 of 7 with the rule, and five tickets had another tier then. Days as text that compare, a dictionary of lists of pairs, an index of -1, a loop that keeps the last value before a break, None for not known, zip, a list inside a dictionary changed in place, its exact output, an animation of the five customers over time, and one practice variation for a change that was written down later than it came into force. Measured in a seeded world of 600 customers.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A training row holds only what was known when the example happened",
    "The last change before a day, with a loop that stops at break",
    "Days as text that compare in the order of time",
    "None for a value that is not known, and never a later value",
    "zip to walk two lists together, and counts kept in a dictionary",
    "What the record said, when a change is written down late (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/join-each-example-with-the-value-it-had-then.json').write_text(text, encoding='utf-8')
print('written')
