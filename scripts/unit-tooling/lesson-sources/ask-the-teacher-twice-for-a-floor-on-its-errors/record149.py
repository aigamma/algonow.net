"""Run with the repository as the working directory."""
import json, pathlib
description = "A teacher gave the same label twice for 17 of 20 tickets, read as 85% right. A worked Python example reads what differs as a floor under its errors."
record = {
  "slug": "ask-the-teacher-twice-for-a-floor-on-its-errors",
  "title": "Ask the teacher twice about the same tickets, and read what differs as a floor under its errors and not as its accuracy",
  "pageTitle": "Ask twice for a floor on the teacher's errors",
  "description": description,
  "summary": "Orbit distills a ticket classifier from a large teacher model that does not always give the same answer. Before a whole run was bought the teacher was asked twice about twenty tickets; it gave the same label twice for 17 of them, and the plan said that 85 percent of its labels are right, where 70 percent of the first asking were right by hand: a label that comes twice can be wrong twice. A worked Python example counts the tickets whose two labels differ and reads them as a floor: at least 3 of the 40 labels are wrong, 7.5 percent or more, where 27.5 percent are, and 8 of the 11 wrong labels are in tickets with the same label twice. zip with strict=True in the for line, a count in a loop, a sorted pair as a key of a dictionary, counting with get, sorted with a key function and a minus sign, a pair inside a pair taken apart, .1% in an f-string, its exact output, an animation of the twenty tickets, and one practice variation that counts for any number of askings with zip and a star. Measured on a seeded teacher and 6,000 tickets.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Two labels that differ hold at least one wrong label: what differs is a floor, and what agrees is not accuracy",
    "Walk two lists together with zip and strict=True",
    "A pair in one order as a dictionary key with tuple(sorted(...))",
    "Sort by the largest count first with a key function and a minus sign",
    "Print a share with .1% in an f-string",
    "The labels of one ticket at a time with zip(*askings), and tuple.count (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/ask-the-teacher-twice-for-a-floor-on-its-errors.json').write_text(text, encoding='utf-8')
print('written')
