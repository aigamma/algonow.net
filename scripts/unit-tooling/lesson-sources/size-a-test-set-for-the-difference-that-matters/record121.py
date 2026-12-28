"""Run with the repository as the working directory."""
import json, pathlib
description = "A new prompt was 3 questions ahead on 200 and shipped as the better one. A worked Python example finds the size the comparison needed: 1,735."
record = {
  "slug": "size-a-test-set-for-the-difference-that-matters",
  "title": "Size a test set for the difference that matters, and name a winner only when the range is clear of zero",
  "pageTitle": "Size a test set for the difference that matters",
  "description": description,
  "summary": "Orbit compared a new prompt with the old one on 200 questions. The new one had 3 more right and shipped as the better prompt; on the next 200 questions it was 2 points behind. With 200 questions, the range in which the true difference could well lie is over 12 points wide. A worked Python example writes down the smallest difference that matters, 3 points, takes from a pilot of 40 questions that the two prompts disagree on 20 percent of them, and works out the size: 1,735 questions. A comparison names a winner only when its whole range is clear of zero, so 200 questions cannot tell, and 1,735 can. A string over several lines and split, three values from one function, a power with two stars, math.sqrt and math.ceil, a comma for thousands in a format, its exact output, an animation of the ranges and of the curve, and one practice variation for prompts that answer different questions.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "The number of questions a comparison needs, from the smallest difference that matters and the share of questions on which two prompts disagree",
    "A range for the difference between two prompts on the same questions, and a verdict of cannot tell when it holds zero",
    "A string over several lines and split, for a small table of marks",
    "Three values from one function, taken apart into names",
    "math.sqrt, math.ceil, and a power with two stars",
    "The number of questions for two prompts that answer different questions (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/size-a-test-set-for-the-difference-that-matters.json').write_text(text, encoding='utf-8')
print('written')
