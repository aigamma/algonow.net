"""Run with the repository as the working directory."""
import json, pathlib
description = "A grader looked for the gold answer anywhere in a reply, and found 5 inside 15. A worked Python example grades the last number of a reply as a number."
record = {
  "slug": "grade-the-last-number-of-a-reply",
  "title": "Grade the last number of a reply, and not a number that it happens to contain",
  "pageTitle": "Grade the last number of a reply",
  "description": description,
  "summary": "Orbit tests an assistant on questions whose answer is a number, and the grader that shipped marked a reply as right when the gold answer was somewhere in its text. Replies show their working, so one that passed 12 on its way to 21 was marked right, a 5 was found inside 15, and a right 1,200 was marked wrong for 1200. A worked Python example takes the last number of a reply, reads it as a number, and compares numbers: eight inline replies, a text inside a text, lstrip, rstrip, and replace, float inside try and except ValueError, reversed over the words, None for nothing found, a difference under a tolerance, True counted as one, its exact output, an animation of both graders beside the grade of a person, and one practice variation that takes a rounded reply with math.isclose.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Grading a reply by its last number, read as a number",
    "Why a text inside a text is no test for a number",
    "lstrip, rstrip, and replace before float, with try and except ValueError",
    "reversed over the words of a text, and None for nothing found",
    "A difference under a tolerance, and True counted as one",
    "math.isclose with a tolerance that is a share (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/grade-the-last-number-of-a-reply.json').write_text(text, encoding='utf-8')
print('written')
