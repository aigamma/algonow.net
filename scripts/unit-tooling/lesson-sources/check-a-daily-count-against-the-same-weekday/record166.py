"""Run with the repository as the working directory."""
import json, pathlib
description = "A check against yesterday fired every Saturday and missed a Monday that lost half its tickets. A worked Python example checks against the same weekday."
record = {
  "slug": "check-a-daily-count-against-the-same-weekday",
  "title": "Check a daily count against the same weekday, so that a quiet weekend is no alarm and a lost Monday is one",
  "pageTitle": "Check a daily count against the same weekday",
  "description": description,
  "summary": "Orbit's pipeline writes one file of support tickets a day, and a check pages the engineer on call when a day has fewer than 70 in 100 of the day before. Support is quiet at the weekend, so the check fired every Saturday, and a Monday that lost half its tickets went through, since it still had more than its Sunday. A worked Python example holds a day against the median of the last five days of its own weekday. A slice with a step, statistics.median, None with is not None, a function handed over as a value, enumerate, datetime.date with timedelta, and a choice in one expression are explained. On ten seeded years the check as shipped fired on 474 plain days and missed all 36 Mondays that lost records; the rule found all 240 such days and fired on no plain day. The mean of the week before, last week alone, other numbers of weeks, and a history without flagged days are measured beside it. One practice variation calls a count that is too high off as well.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Check a daily count against the same weekday: the median of the last five days that have it",
    "A slice with a step, and why a start below zero needs a guard",
    "statistics.median, and None for a day with nothing to go by",
    "is not None with and, and a comparison in whole numbers",
    "A function handed over as a value, enumerate, and datetime.date with timedelta",
    "A count that is too high is off as well (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/check-a-daily-count-against-the-same-weekday.json').write_text(text, encoding='utf-8')
print('written')
