"""Run with the repository as the working directory."""
import json, pathlib
description = "A judge model passed more answers of the worse model. A worked Python example weighs each pile of the judge by answers that people checked."
record = {
  "slug": "correct-a-judged-pass-rate-with-a-checked-sample",
  "title": "Correct a judged pass rate with a sample that people checked, so that the errors of the judge do not pick the winner",
  "pageTitle": "Correct a judged pass rate with a checked sample",
  "description": description,
  "summary": "Orbit compared two answer models with a judge model that says pass or fail, and shipped the one with the higher judged rate. But the judge passes a bad answer more easily when it is long, and one model writes long answers. A worked Python example has people check some answers that the judge passed and some that it failed, and lets each pile count for its share of all answers, times the share of its checked answers that people call good. A key of two letters taken apart into two names, in on a dictionary and on a text, raise with a message, a truth value times a number, a chained comparison, a loop over pairs, continue, and a share written as a percentage are explained. In a seeded evaluation the judged rates put the better model ahead in 21 of 1,000 runs, and the rule in 868 with 25 checked answers of each pile. The checked answers alone, the judged rate less the gap, and a correction with the error rates of the judge are measured beside it. One practice variation gives the judge a third verdict.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A judged rate is the rate of the judge: weigh each pile of its verdicts by answers that people checked",
    "A key of two letters taken apart into two names, and in on a dictionary and on a text",
    "raise ValueError with a message, so that a mistyped input is not counted silently",
    "A chained comparison, a loop over pairs written in place, and continue",
    "A share written as a percentage in an f-string",
    "A pile for every verdict, from the items of a dictionary (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/correct-a-judged-pass-rate-with-a-checked-sample.json').write_text(text, encoding='utf-8')
print('written')
