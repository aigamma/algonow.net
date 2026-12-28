"""Run with the repository as the working directory."""
import json, pathlib
description = "A script kept the first tokens that fit, so long conversations lost their answers. A worked Python example cuts the oldest part of the prompt instead."
record = {
  "slug": "cut-the-prompt-not-the-answer-when-an-example-is-too-long",
  "title": "Cut the prompt, not the answer, when a training example is too long for the model",
  "pageTitle": "Cut the prompt, not the answer",
  "description": description,
  "summary": "Orbit fine-tunes a model on support conversations: an example is a prompt and the answer to learn. The script that shipped joined the two and kept the first tokens that fit, so a long conversation lost its answer: cut in the middle, or gone. A worked Python example keeps the answer whole, gives the room that is left to the end of the prompt, and drops an example whose answer leaves no room. Four inline examples as a dictionary of pairs of lists, two lists added, a slice from the start and a slice from the end, the trap of a slice from minus zero, None for a dropped example, its exact output, an animation in which words are struck out at either end, and one practice variation that drops an example whose prompt would be cut too short.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Truncation that keeps the answer whole and cuts the oldest part of the prompt",
    "A slice from the start, and a slice from the end with a minus sign",
    "The trap of minus zero: a slice of the last zero items is the whole list",
    "Two lists added into a new one",
    "None for an example that is dropped, and a count of the dropped",
    "A test with two parts for a prompt that is cut too short (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/cut-the-prompt-not-the-answer-when-an-example-is-too-long.json').write_text(text, encoding='utf-8')
print('written')
