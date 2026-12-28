"""Run with the repository as the working directory."""
import json, pathlib
description = "A day was the first ten characters of a timestamp, and events near midnight went a day off. A worked Python example files each event by its day in UTC."
record = {
  "slug": "partition-events-by-the-utc-day",
  "title": "Put each event in the day of one clock, so that the file of a day holds the same events wherever it is computed",
  "pageTitle": "Partition events by the UTC day",
  "description": description,
  "summary": "Orbit's pipeline writes one file of conversations for each day, and the day was the first ten characters of the timestamp. The timestamps come from servers with several offsets from UTC, so an event at 23:40 in New York, which is 04:40 on the next day in UTC, went into the file of the day before, and a timestamp in another format made a file of its own. A worked Python example reads each timestamp as a moment, takes its day in UTC, and sets aside what names no moment: twelve inline events, fromisoformat, try and except, tzinfo is None, astimezone, date and isoformat, pairs that sort themselves, its exact output, an animation of the events on one clock, and one practice variation for the day of an office nine hours ahead.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A timestamp read as a moment, and its day in UTC",
    "datetime.fromisoformat, astimezone, and date",
    "try and except, and tzinfo is None",
    "Pairs that sort themselves, and sorted on a dictionary",
    "A clock some hours ahead with timedelta and timezone (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/partition-events-by-the-utc-day.json').write_text(text, encoding='utf-8')
print('written')
