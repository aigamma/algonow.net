"""Run with the repository as the working directory."""
import json, pathlib
description = "A nightly export failed part of the way, and the trainer read 3 of 8 records. A worked Python example writes to a temporary file and renames it."
record = {
  "slug": "write-to-a-temporary-file-then-rename",
  "title": "Write a file under a temporary name and rename it, so that no reader finds half of it",
  "pageTitle": "Write to a temporary file, then rename",
  "description": description,
  "summary": "Orbit's pipeline writes its training tickets to one JSONL file every night, and the trainer reads it in the morning. The job that shipped opened the file itself, so when the source went away part of the way through, the file held the first few records, read cleanly, and yesterday's complete file was gone. A worked Python example writes under a temporary name beside the file and puts it in place with one rename when every record is written: eight inline tickets, a generator that fails, with and open, flush and fsync, os.replace, try and except, its exact output, an animation of the three files, and one practice variation that refuses an export with no records.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A temporary file beside the real one, and one rename",
    "with and open: a file that is closed when an error passes",
    "flush, then os.fsync, then os.replace",
    "A generator that fails part of the way, and try with except",
    "Refuse an export with no records (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/write-to-a-temporary-file-then-rename.json').write_text(text, encoding='utf-8')
print('written')
