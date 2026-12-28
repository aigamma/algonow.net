"""Run with the repository as the working directory."""
import json, pathlib
description = "A reply one line short moved every label after it to the wrong ticket. A worked Python example puts an id on every line and takes each label by its id."
record = {
  "slug": "match-batched-teacher-answers-by-id",
  "title": "Match the answers of a batched teacher by id, not by position, so that one missing line does not move every label after it",
  "pageTitle": "Match batched teacher answers by id",
  "description": description,
  "summary": "Orbit distills a large model into a small one that sorts tickets, and to save money the labeling script put several tickets into one call and took the lines of the reply in order. One reply was a line short and one began with a line that was no answer, so every label after such a line went to the wrong ticket, and nothing said so. A worked Python example puts every ticket into the prompt with its id, takes each label by its id, and asks again for a ticket without a line: of twelve inline tickets, by position 5 of 11 labels are wrong and one ticket has none, and by id all twelve are right in one call more. range with a step, zip that stops at the shorter list, partition, a condition of three parts, update, a loop with a fixed number of rounds, its exact output, an animation of three calls read both ways, and one practice variation for a ticket that the teacher writes twice.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Several items in one call to a model: an id on every line, and answers taken by id",
    "zip stops at the shorter list and says nothing; strict=True makes it raise",
    "partition: three parts of a line, whether or not the separator is there",
    "range with a step and a slice, to cut a list into calls",
    "A loop with a fixed number of rounds that asks again for what is missing",
    "An id with two different labels gets none (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/match-batched-teacher-answers-by-id.json').write_text(text, encoding='utf-8')
print('written')
