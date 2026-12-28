"""Run with the repository as the working directory."""
import json, pathlib
description = "One number said 7 of 12 answers right, and the wrong stage was fixed. A worked Python example counts the wrong answers by the stage that failed."
record = {
  "slug": "count-which-stage-failed-before-you-fix-one",
  "title": "Count which stage of a pipeline failed before you fix one",
  "pageTitle": "Count which stage failed before you fix one",
  "description": description,
  "summary": "Orbit's assistant answers a question in two stages: a retriever picks three chunks, and a generator writes the answer from them. The evaluation reported one number, 7 of 12 questions right, and the team spent two weeks on the generator's prompt. The log already said where the wrong answers came from: for 4 of the 5, the chunk with the answer had not been retrieved. A worked Python example asks of every wrong answer whether the passage was among the retrieved chunks, counts the wrong answers by the stage that failed, and works out what a perfect version of each stage could reach: about 86 percent for the retriever and at most 67 for the generator. A record taken apart in the for line, in and not in on a list, a function with three answers, a pair of truth values as a key, its exact output, an animation of the log, and one practice variation that splits the retriever into its two steps.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The wrong answers of a pipeline counted by the stage that failed, before a stage is chosen to work on",
    "in and not in on a list",
    "A function that returns one of three answers, and None as a no",
    "A pair of truth values as the key of a dictionary",
    "A guard before a division, and a percent in a format",
    "A failure named after the step that lost the passage (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/count-which-stage-failed-before-you-fix-one.json').write_text(text, encoding='utf-8')
print('written')
