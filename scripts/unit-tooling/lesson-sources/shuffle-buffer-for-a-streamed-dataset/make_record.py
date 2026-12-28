import json, pathlib
description = "A dataset written label by label trained one label at a time. A worked Python example mixes the stream with a buffer, and shows what a buffer cannot do."
record = {
  "slug": "shuffle-buffer-for-a-streamed-dataset",
  "title": "Shuffle a stream with a buffer, so a dataset written label by label does not train one label at a time",
  "pageTitle": "Shuffle buffer for a streamed dataset",
  "description": description,
  "summary": "Orbit trains a ticket classifier on a dataset that is too large to hold in memory, so the loader reads it as a stream. The export wrote one file for each label, and the loader read the files one after another, so every batch held one label. A worked Python example mixes the stream with a buffer: it holds a few tickets, hands out one of them at random, and puts the next ticket of the stream in its place. On three files of four tickets, a buffer of four turns three batches of one label into three mixed ones, and no ticket comes out more than three places early: a buffer can only mix what is in it. On three thousand tickets in three files, a buffer of 10 leaves 89 to 92 of the 94 batches with one label, a buffer of 1,000 leaves at most 2, and the first refund ticket still comes only in batch 32 to 34. It uses generator functions and yield, a stream fed into a stream, continue, random.Random with a seed, a set, and raise with try and except. Its exact output, an animation of the stream, the buffer, and the batches, and one practice variation that reads the files in turn.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Generator functions: yield hands out one item at a time",
    "One stream fed into another, without a list in between",
    "A buffer as a list: replace one entry, and shuffle what is left at the end",
    "random.Random with a seed, so that a mixed order can be repeated",
    "A loop that goes on while something was taken (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/shuffle-buffer-for-a-streamed-dataset.json').write_text(text, encoding='utf-8')
print('written')
