"""Run with the repository as the working directory."""
import json, pathlib
description = "A prompt cut at its limit lost half a chunk and the whole question. A worked Python example sets the question's room aside and adds only whole chunks."
record = {
  "slug": "fill-the-context-budget-with-whole-chunks",
  "title": "Fill the context budget with whole chunks, so that neither a chunk nor the question is cut in the middle",
  "pageTitle": "Fill the context budget with whole chunks",
  "description": description,
  "summary": "Orbit's assistant builds its prompt from the instructions, the retrieved chunks in the order of their rank, and the question at the end, for a room of 60 tokens. What shipped joined all of it and cut the prompt at the limit: the cut went through the fourth chunk and took the question with it. A worked Python example sets the room of the instructions and of the question aside first, and then adds whole chunks while they fit: five inline chunks, plus equals on a list, join, a slice that cuts blindly, a running total, break, min and max to clamp, raise for a limit that cannot work, its exact output, an animation of the parts as bars against the limit, and one practice variation that skips a chunk that does not fit and tries the next.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A token budget: the fixed parts first, then the chunks in rank order",
    "A running total, and break at the first item that does not fit",
    "min and max to clamp a value between two bounds",
    "join, and a list built from three lists",
    "continue in the place of break (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/fill-the-context-budget-with-whole-chunks.json').write_text(text, encoding='utf-8')
print('written')
