"""Run with the repository as the working directory."""
import json, pathlib
description = "A batch padded on the right made a model answer nothing for all but its longest prompt. A worked Python example pads on the left and checks it."
record = {
  "slug": "pad-on-the-left-when-a-model-writes-on-from-a-batch",
  "title": "Pad on the left when a model writes on from a batch, so that every row ends with the last token of its prompt",
  "pageTitle": "Pad a batch on the left when the model writes on",
  "description": description,
  "summary": "Orbit scores its fine-tuned model during training by letting it write on from held out prompts in batches. The shorter prompts were padded on the right, as in training, so the model found a pad at the end of every row but the longest and wrote nothing for it, and the score said the fine-tune had failed. A worked Python example pads the batch on the left, so that every row ends with the last token of its prompt, and checks that each prompt gets in the batch what it gets alone: one of three with the pads on the right, three of three with the pads on the left. A list times a number, + on lists, the last item, get with a fallback, a function handed to a function, a copy with list, break, an empty text that counts as false, its exact output, an animation of the batch both ways, and one practice variation that cuts a prompt that is too long at its start. Measured on 200 seeded prompts for a small stand-in model.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A model writes on from the right end of a row, so that end must be the end of the prompt",
    "Pad on the left for writing on; pads on the right are for training",
    "A list times a number, + on lists, and the last item with an index of -1",
    "A function handed to a function as a value",
    "A copy with list, break, and an empty text that counts as false",
    "Cut a prompt that is too long at its start (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/pad-on-the-left-when-a-model-writes-on-from-a-batch.json').write_text(text, encoding='utf-8')
print('written')
