"""Run with the repository as the working directory."""
import json, pathlib
description = "Two sorted files read one after the other gave customers two totals each. A worked Python example adds up in one pass and refuses a stream out of order."
record = {
  "slug": "group-a-sorted-stream-and-refuse-one-that-is-not",
  "title": "Group a sorted stream in one pass, and refuse a stream that is not sorted instead of writing totals that are half of the truth",
  "pageTitle": "Group a sorted stream, and refuse one that is not",
  "description": description,
  "summary": "Orbit bills by the tokens of a day with a job that reads usage records sorted by customer and writes a total whenever the customer changes. One day the records came as two sorted files, read one after the other: a customer in both files got two totals, the table kept the last one, and customers were billed for a part of what they used. A worked Python example adds up a sorted stream in one pass and raises an error that says where when a customer comes after a later one: as shipped six totals for four customers and 4,300 tokens billed of 6,800, and with the records in order one total each. A pair taken apart beside a counted place, None and is not None, the total after the loop, < on text, raise with try and except, dict of a list of pairs, sorted and sum, its exact output, an animation of both passes, and one practice variation that reads two sorted files in their common order with heapq.merge. Measured on a seeded day of 30,794 records in four files.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "One pass over a sorted stream holds one open group, and so one name and one number",
    "Write the last group after the loop",
    "Check the order that the job depends on, and stop at the first record out of place",
    "raise ValueError with a message, and try with except to take it up",
    "Text compares letter by letter, and dict keeps the last value of a key",
    "Read two sorted files in their common order with heapq.merge and a key (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/group-a-sorted-stream-and-refuse-one-that-is-not.json').write_text(text, encoding='utf-8')
print('written')
