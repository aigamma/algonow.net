"""Run with the repository as the working directory."""
import json, pathlib
description = "Training wrote a chat one way and serving built its prompt another. A worked Python example uses one function for both and checks that the two agree."
record = {
  "slug": "one-prompt-template-for-training-and-serving",
  "title": "Write the prompt with one function for training and for serving, and check that the two agree character by character",
  "pageTitle": "One prompt template for training and serving",
  "description": description,
  "summary": "Orbit fine-tuned its assistant on support chats that a training script wrote as text, and months later the serving code built its prompt in its own way: an empty line between the messages, a space after the last colon, and no end token after an earlier answer. The model had never seen a text that begins as that prompt does. A worked Python example writes a chat with one function for both, lets serving stop where the answer begins, and checks that every training text is the serving prompt followed by the answer: on four inline chats the check passes for none as shipped, with the first difference at character 25 of the first chat, and for all four with the rule. A text built in a loop, a slice of one character, enumerate from 1, repr inside an f-string, its exact output, an animation of the texts cell by cell, and one practice variation that cleans the ends of a message inside the function.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "One function that writes a chat as text, for training and for serving",
    "A check that a training text is the serving prompt followed by the answer",
    "The first place at which two texts differ, with a slice that cannot fail",
    "repr and !r to see a line break and a space at the end",
    "enumerate from 1, and all but the last item of a list",
    "Clean a message inside the one function (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/one-prompt-template-for-training-and-serving.json').write_text(text, encoding='utf-8')
print('written')
