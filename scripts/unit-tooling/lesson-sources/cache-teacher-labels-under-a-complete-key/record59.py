"""Run with the repository as the working directory."""
import json, pathlib
description = "A cache keyed by the prompt alone gave a new teacher's run the old teacher's labels. A worked Python example keys by teacher, instruction, and prompt."
record = {
  "slug": "cache-teacher-labels-under-a-complete-key",
  "title": "Key cached teacher labels by everything that shapes the answer, so that a new teacher is asked again",
  "pageTitle": "Cache teacher labels under a complete key",
  "description": description,
  "summary": "Orbit labels its distillation set with a teacher model and caches the labels, so that a repeated run does not pay twice. The cache that shipped was keyed by the prompt alone, so when the team moved to a newer teacher with a new instruction, every prompt was found and the new teacher was never asked: 5 of 12 labels in the new set were the old teacher's. A worked Python example makes the key out of the teacher, the instruction, and the prompt: twelve inline prompts, a dictionary as a cache, a tuple as a key, a function handed to a function, calls counted in a list, its exact output, an animation of both caches, and one practice variation that writes the key as text for a cache in a file.",
  "track": "distillation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A cache key that holds everything the answer depends on",
    "A dictionary as a cache, and not in",
    "A tuple as a dictionary key",
    "A function handed to a function",
    "A key of text in which no part runs into the next (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/cache-teacher-labels-under-a-complete-key.json').write_text(text, encoding='utf-8')
print('written')
