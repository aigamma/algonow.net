"""Run with the repository as the working directory."""
import json, pathlib
description = "An old release note matched a hair better than the new one, so the old limit was the answer. A worked Python example breaks near ties by the newer page."
record = {
  "slug": "break-a-near-tie-in-match-by-the-newer-page",
  "title": "Break a near tie in match by the newer page, so that an old release note does not answer for the one that replaced it",
  "pageTitle": "Break a near tie by the newer page",
  "description": description,
  "summary": "Orbit's assistant told a user that an export may have 1,000 rows: a release note from 2024 matched the question with 0.82, the note from 2026 that says 10,000 with 0.79, and the search ranked by the match alone. A worked Python example calls matches within a small margin of the best one near ties, puts the newest page of them first, and does the same again with the chunks that are left, so a page that matches clearly best stays first however old it is. Four inline questions as a dictionary of lists of tuples, days that compare as days, sorted with a key in reverse, a rounded difference, the best so far in a loop, a while loop on a list that shrinks, its exact output, an animation of the near ties, and one practice variation in which a review counts as the day of a page.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Near ties: matches within a margin of the best one, and the newest page first",
    "date from datetime, and days that compare as days",
    "A difference of floats, rounded before it is compared",
    "The best so far in a loop, begun at the best match",
    "A while loop on a copy that shrinks, with remove",
    "A test with two parts for a value that may be None (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/break-a-near-tie-in-match-by-the-newer-page.json').write_text(text, encoding='utf-8')
print('written')
