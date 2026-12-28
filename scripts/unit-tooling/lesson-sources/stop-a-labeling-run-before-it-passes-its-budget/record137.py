"""Run with the repository as the working directory."""
import json, pathlib
description = "A run was planned from its input alone and cost more than twice its budget. A worked Python example sets aside the worst case before every call."
record = {
  "slug": "stop-a-labeling-run-before-it-passes-its-budget",
  "title": "Stop a labeling run before it passes its budget, by setting aside the worst case of every call before the call",
  "pageTitle": "Stop a labeling run before it passes its budget",
  "description": description,
  "summary": "Orbit pays a teacher model to label tickets, and the script that shipped estimated a run from the tokens of its input, saw that they cost less than the budget, and never looked at the money again. What the teacher writes costs five times as much a token as what it reads, so a run planned at under two cents cost nearly five. A worked Python example sets aside the most that a call can cost, its input and the longest answer that it may write, before every call, stops before the call that could pass the budget, and adds what a call really cost after it: of eight inline tickets, what shipped labels all 8 for $0.048360 against a budget of $0.020000, and the rule labels 3 for $0.019350. Whole numbers for money, a tuple taken apart in the for line, three results from one function, a return in the middle of a loop, whole division and its remainder, its exact output, an animation of the money call by call, and one practice variation for calls that go out at once.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Set aside the worst case of a call before the call, and settle it after",
    "Why an estimate from the input alone misses most of the bill",
    "Whole numbers for money, written as text with // and %",
    "Three results from one function, and a return in the middle of a loop",
    "A tuple taken apart in the for line",
    "Count what is promised to calls that are on their way (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/stop-a-labeling-run-before-it-passes-its-budget.json').write_text(text, encoding='utf-8')
print('written')
