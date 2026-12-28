import json, pathlib
description = "A teacher run with a token limit cut its longest answers off, and the student learned from them. A worked Python example keeps only finished outputs."
record = {
  "slug": "keep-only-finished-teacher-outputs",
  "title": "Keep only the teacher outputs that finished, so the student does not learn to stop in the middle",
  "pageTitle": "Keep only finished teacher outputs",
  "description": description,
  "summary": "Orbit distills a large model into a small one that turns a support ticket into a short JSON answer. To save money the teacher was run with a limit of 32 output tokens, and for long tickets its answer was cut off in the middle. Every output went into the training file, so the student learned from answers that stop in the middle. A worked Python example keeps an output only when the teacher finished it and the text is complete JSON, and counts the others by reason. Of seven outputs it keeps three: two were cut off at the limit, one broke off although the teacher reported that it was done, and one was stopped by a filter. The tickets of the outputs that were cut off are more than four times as long as the others, so dropping them is not neutral: in a simulated run of 2,000 tickets only 30 outputs are cut off, and they are 30 of the 100 longest tickets. It uses a list of dictionaries, a function that returns a reason or None, is None, json.loads with try and except, a dictionary of counts built with get, and dict made from a list of pairs. Its exact output, an animation of the seven outputs, and one practice variation that lists what to send to the teacher again.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A function that returns a reason, or None when all is well",
    "is None, to tell no reason from any other value",
    "json.loads under try and except, as a test of completeness",
    "A dictionary of counts built with get",
    "dict made from a list of pairs, for looking things up"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-only-finished-teacher-outputs.json').write_text(text, encoding='utf-8')
print('written')
