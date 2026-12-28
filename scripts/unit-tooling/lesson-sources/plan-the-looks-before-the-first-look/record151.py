"""Run with the repository as the working directory."""
import json, pathlib
description = "A comparison stopped at the first look that won, and the win was gone at 500 tickets. A worked Python example shares one false alarm among the looks."
record = {
  "slug": "plan-the-looks-before-the-first-look",
  "title": "Plan the looks at a running comparison before the first look, and share one chance of a false alarm among them",
  "pageTitle": "Plan the looks before the first look",
  "description": description,
  "summary": "Orbit compares a new prompt with the one in use on tickets that are graded as they come in. The team looked after every fifty tickets and stopped at the first look at which the prompts were further apart than 1.96, the bound for one look: the third look, and the new prompt shipped, though after 500 tickets nothing was left of the difference. A worked Python example counts the looks before the first one and shares the one chance of a false alarm among them: ten looks get the bound 2.81, no look is beyond it, and the last look is at 0.41. A triple taken apart beside a counted place, statistics.NormalDist and inv_cdf, abs, a return inside a loop with None for no result, three values as one result, the last item of a list, its exact output, an animation of the ten looks against both bounds, and one practice variation that gives later looks a larger share. Measured on 2,000 seeded evaluations: 366 false alarms as shipped, 49 with the rule.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Every look at a running comparison is one more chance of a false alarm",
    "Decide the number of looks first, and share the chance among them",
    "statistics.NormalDist().inv_cdf for a bound",
    "A return inside a loop, and None when no item fits",
    "Three values as one result, taken apart by the caller",
    "Shares that grow with the number of the look, with range and a sum of parts (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/plan-the-looks-before-the-first-look.json').write_text(text, encoding='utf-8')
print('written')
