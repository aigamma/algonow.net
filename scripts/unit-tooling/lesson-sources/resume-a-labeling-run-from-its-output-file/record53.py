"""Run with the repository as the working directory."""
import json, pathlib
description = "A labeling job wrote its file at the end, so a killed run paid for every label twice. A worked Python example appends each label and reads the file first."
record = {
  "slug": "resume-a-labeling-run-from-its-output-file",
  "title": "Resume a teacher labeling run from its output file, so a killed run does not pay for the same labels twice",
  "pageTitle": "Resume a labeling run without paying twice",
  "description": description,
  "summary": "Orbit pays a large teacher model to label prompts for a small one. The job that shipped kept the labels in memory and wrote the file when it was done, so when a run was killed, the next run paid for every label again. A worked Python example writes each label as it arrives, one record to a line, reads the file before asking, and counts a line that was cut off as nothing: eight inline prompts, open for appending, flush, json.loads inside try and except, three results from one function, its exact output, an animation of two runs, and one practice variation that counts only the records of the current teacher.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "open for appending, with, and flush",
    "One JSON record to a line, written and read",
    "try and except around json.loads",
    "A function that returns three results",
    "dict.get for a field a record may lack (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/resume-a-labeling-run-from-its-output-file.json').write_text(text, encoding='utf-8')
print('written')
