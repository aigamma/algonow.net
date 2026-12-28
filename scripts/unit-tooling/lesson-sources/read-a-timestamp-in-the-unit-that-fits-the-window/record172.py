"""Run with the repository as the working directory."""
import json, pathlib
description = "A pipeline read every timestamp as seconds and filed millisecond stamps under days far away. A worked Python example reads each in the unit that fits."
record = {
  "slug": "read-a-timestamp-in-the-unit-that-fits-the-window",
  "title": "Read a timestamp in the unit that fits the window, so that milliseconds are not filed as seconds",
  "pageTitle": "Read a timestamp in the unit that fits the window",
  "description": description,
  "summary": "Orbit files every event under the day it happened. Its sources write the time in seconds, in milliseconds and in microseconds, each as a plain number, and the pipeline that shipped read every stamp as seconds: the events of two sources went under days millions of days away, and no error was raised. A worked Python example reads a stamp in the one unit that puts it inside a window, from the launch of the product to the end of the batch, and sets aside a stamp that fits in no unit. A tuple of pairs taken apart in a for line, division with one slash and with two, a comparison that asks two things at once, try and except with continue, and setdefault are explained. On a seeded week of 20,000 events, 14,351 were filed under a wrong day as shipped; the rule filed every event with a right clock under its day and set 126 of 168 stamps of a wrong clock aside. A table of units by source, a count of digits, and a single line by size are measured too. One practice variation lists the units that each source wrote.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Read a number in the one unit that puts it inside a window, and refuse what fits nowhere",
    "A tuple of pairs taken apart in a for line, and a pair returned and taken apart",
    "Division with one slash and with two, and a comparison that asks two things at once",
    "try and except with continue, so that a refusal sets one event aside",
    "A dictionary of lists with setdefault, and datetime.fromtimestamp with a time zone",
    "For each source a list of its units, each once, in the order they came (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/read-a-timestamp-in-the-unit-that-fits-the-window.json').write_text(text, encoding='utf-8')
print('written')
