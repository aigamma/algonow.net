"""Run with the repository as the working directory."""
import json, pathlib
description = "A threshold was chosen and scored on the same tickets, and the number was too high. A worked Python example chooses on one part and reports on the other."
record = {
  "slug": "choose-a-threshold-on-one-set-report-on-another",
  "title": "Choose a threshold on one set of tickets, and report its accuracy on another, so that the number can be believed",
  "pageTitle": "Choose a threshold on one set, report on another",
  "description": description,
  "summary": "Orbit flags a ticket as urgent when its score reaches a threshold. The team tried nine thresholds on 24 labeled tickets, kept the best, and reported its accuracy on those same tickets: the best of nine tries on the tickets that the tries were made on, which is too high by construction. A worked Python example splits the tickets before it looks, chooses the threshold on the first twelve, and reports its accuracy on the twelve that the choice never saw, 66.7 percent where it looked like 91.7: 24 inline tickets, a comparison kept as a value, a guard that raises, the best so far with None, slices, its exact output, an animation of the two parts, and one practice variation that makes a miss cost five times a false alarm.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Choosing on one part of the data and reporting on another",
    "A comparison kept as a value, and two truth values compared",
    "The best so far, with None and is None",
    "A guard that raises ValueError",
    "A cost for each kind of wrong decision (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/choose-a-threshold-on-one-set-report-on-another.json').write_text(text, encoding='utf-8')
print('written')
