"""Run with the repository as the working directory."""
import json, pathlib
description = "A candidate with a higher average shipped and failed two cases that must never fail. A worked Python example checks those one by one and counts the rest."
record = {
  "slug": "gate-a-release-on-must-pass-cases",
  "title": "Gate a release on the cases that must pass, so that a higher average cannot hide a failure that is not acceptable",
  "pageTitle": "Gate a release on must-pass cases",
  "description": description,
  "summary": "Orbit releases a new version of its support assistant when its average on the evaluation set is not lower than that of the version in use. A candidate scored 21 of 24 where the baseline scored 20, and it shipped, although two of the three cases it failed must never fail. A worked Python example checks the must-pass cases one by one, counts the others together with an allowance, and names the cases that went from pass to fail: 24 inline cases and three candidates, a list of failures with in and not in, a list of reasons as a result, two results from one function, its exact output, an animation of the runs as a grid, and one practice variation for a run that stopped early.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A release gate: must-pass cases one by one, the rest as a count",
    "A list of failures, asked with in and not in",
    "A list of reasons as a result, and not on an empty list",
    "Two results from one function",
    "elif for a case that did not run (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/gate-a-release-on-must-pass-cases.json').write_text(text, encoding='utf-8')
print('written')
