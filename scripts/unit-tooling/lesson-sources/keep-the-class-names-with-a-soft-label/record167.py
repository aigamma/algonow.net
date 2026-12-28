"""Run with the repository as the working directory."""
import json, pathlib
description = "A list of shares was read in the order of a class list that had changed, and a student learned the wrong class. A worked Python example keeps the names."
record = {
  "slug": "keep-the-class-names-with-a-soft-label",
  "title": "Keep the names of the classes with a soft label, so that a share is never read as that of another class",
  "pageTitle": "Keep the class names with a soft label",
  "description": description,
  "summary": "Orbit distills a classifier for support tickets, and stored each soft label of the teacher as a list of shares. The training code read the shares in the order of its own sorted list of classes. Then a class was added, and a row written before now teaches returns for a parcel that does not come, while its shares still add up to one. A worked Python example keeps the names of the classes beside the shares and takes each share by its name. dict and zip, zip with strict, get with a default, in on a list and on a dictionary, raise with a message, and two values returned as a pair are explained. A small student on seeded soft labels was right for 4.8% of the shipping tickets when the rows were read by place, and for 90.3% when they were read by name. A check of the lengths, a list of classes that only grows, and rows in other orders of the same names are measured beside it. One practice variation reads an old name of a class under its new name.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Keep the names of the classes with a soft label, and take each share by its name",
    "dict and zip, and why zip stops at the shorter list without a word",
    "zip with strict=True in a loop that takes each pair apart",
    "get with a default, and in on a list and on a dictionary",
    "raise ValueError for a name that is no class or stands twice",
    "An old name of a class read under its new name (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-the-class-names-with-a-soft-label.json').write_text(text, encoding='utf-8')
print('written')
