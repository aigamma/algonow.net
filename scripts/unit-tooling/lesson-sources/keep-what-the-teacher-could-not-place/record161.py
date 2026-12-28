"""Run with the repository as the working directory."""
import json, pathlib
description = "A teacher that says none of these has given a label. A worked Python example keeps those rows as a class of their own, so that the student can say so too."
record = {
  "slug": "keep-what-the-teacher-could-not-place",
  "title": "Keep what the teacher could not place as a class of its own, so that the student can say so too",
  "pageTitle": "Keep what the teacher could not place",
  "description": description,
  "summary": "Orbit trains a small student model to send tickets to a queue, from the answers of a large teacher model that was told to name a queue. For a ticket that belongs in none the teacher said so, in several ways, and the pipeline dropped those rows as bad rows. So the student never saw such a ticket and sends every ticket to a queue. A worked Python example keeps each of those rows under one label of its own and trains a student of word counts with it as a class. in on a list, a default argument, a dictionary of counts with get, setdefault, two values returned and taken apart, a set of known words, logarithms that are added, max with key=dict.get, its exact output, an animation with the rows and what both students say, and one practice variation that reads the name of a queue with capitals, blanks and full stops. Measured on 3,000 seeded tickets with a stand-in teacher: without the 458 rows the student sent all 1,077 served tickets of no queue to a queue, and with them it put 1,041 under the label and no ticket of a queue.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "An answer that names no class is a label: keep the row under one label of its own",
    "A student of word counts: a dictionary with get, and setdefault for a dictionary of dictionaries",
    "Two values returned and taken apart, and a set of the known words",
    "Logarithms added where shares would be multiplied, with one added to every count",
    "max with key=dict.get gives the key of the largest value",
    "Read a name whatever its capitals, blanks and full stops, with strip and lower (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-what-the-teacher-could-not-place.json').write_text(text, encoding='utf-8')
print('written')
