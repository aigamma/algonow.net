"""Run with the repository as the working directory."""
import json, pathlib
description = "A ticket opened two days ago was labeled no: it had not been escalated yet. A worked Python example gives every example the same window, and waits."
record = {
  "slug": "label-an-example-only-after-its-window-has-closed",
  "title": "Label an example only after its window has closed, so that not yet is never written down as a no",
  "pageTitle": "Label an example only after its window has closed",
  "description": description,
  "summary": "Orbit built a training set from a snapshot of support tickets: a ticket with an escalation on file was a yes, and every other one a no. But an escalation comes days later, so a ticket opened two days ago got the same no as one that never escalated, and a month later that label was wrong. A worked Python example gives every ticket the same window of 14 days, answers yes or no only when the window has closed, and None for not yet: of eight tickets, five get a label and three wait, and no label changes later. Dates from text with date.fromisoformat, one day less another as a number of days, None as a third answer, a chain of returns, a refusal with raise, get with a default, its exact output, an animation of the windows on a line of days, and one practice variation with timedelta.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A label with a deadline: the same window for every example",
    "None as a third answer beside 1 and 0, asked with is None",
    "date.fromisoformat, and one day less another as a number of days",
    "A chain of returns whose order is part of the rule",
    "get with a default, and a refusal with raise ValueError",
    "A date plus a timedelta, and isoformat to turn it back into text (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/label-an-example-only-after-its-window-has-closed.json').write_text(text, encoding='utf-8')
print('written')
