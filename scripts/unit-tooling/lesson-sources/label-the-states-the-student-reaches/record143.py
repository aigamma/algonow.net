"""Run with the repository as the working directory."""
import json, pathlib
description = "A student trained on a teacher's runs was lost after its first slip. A worked Python example asks the teacher at the states that the student reached."
record = {
  "slug": "label-the-states-the-student-reaches",
  "title": "Label the states the student reaches, because the runs of a teacher that never slips do not show them",
  "pageTitle": "Label the states the student reaches",
  "description": description,
  "summary": "Orbit distilled a refund assistant from the transcripts of a teacher that never makes a wrong move, so the student had no example for the state after one of its own slips: there it did something it knew, and the task was never done, and more transcripts of the teacher showed the same states again. A worked Python example runs the student, collects the states that it reached and its table has no row for, asks the teacher for its move in each, and trains again: of ten inline tasks 5 are done as shipped and all 10 after three states were asked about. A pair as a state and as a key of a dictionary, an empty string that counts as false, get with a fallback, a loop with a limit, three results from one function, a set and sorted, a copy with dict, its exact output, an animation of both runs of the ten tasks, and one practice variation that spends a budget on the states in which the most tasks were lost. Measured on a seeded world of longer tasks.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Why the runs of a teacher that never slips cannot show the state after a slip",
    "Collect the states that the student reached and has no example for",
    "Ask the teacher at those states, add the answers, and train again, round after round",
    "A pair as a key of a dictionary, and get with a fallback",
    "A set that keeps each state once, and sorted for a steady order",
    "Spend a labeling budget where the most tasks were lost (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/label-the-states-the-student-reaches.json').write_text(text, encoding='utf-8')
print('written')
