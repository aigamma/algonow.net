"""Run with the repository as the working directory."""
import json, pathlib
description = "A learning rate sweep trained one list of weights five times and picked the rate it tried last. A worked Python example copies the start for every trial."
record = {
  "slug": "start-every-trial-from-a-fresh-copy-of-the-weights",
  "title": "Start every trial of a sweep from a fresh copy of the weights, and check that the start comes out as it went in",
  "pageTitle": "Start every trial from a fresh copy of the weights",
  "description": description,
  "summary": "Before a long fine-tuning run, Orbit tries five learning rates for twenty steps each and keeps the one with the lowest validation loss. The sweep that shipped gave the pretrained weights a second name and trained under it. A second name is not a copy: every trial changed the same list, so each began where the last had stopped, and the rate that was tried last looked best. A worked Python example gives every trial its own copy of the starting weights and checks that the start comes out as it went in: the pick moves from 0.03 to 0.3, which from a fresh copy reaches a loss of 0.331 where 0.03 reaches 0.555. A second name for a list, list() for a copy, a function that changes the list it is handed, a pair of a loss and a rate with min, reversed, assert inside a function, its exact output, an animation of both sweeps, and one practice variation for weights that are a list of lists.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A sweep in which every trial trains its own copy of the starting weights, so that one thing differs between trials",
    "A second name for a list is the same list; list() makes a new one",
    "A function that changes the list it is handed, and what its caller sees",
    "A pair of a loss and a rate, and min for the lowest loss",
    "assert inside a function, as a check that an input came out as it went in",
    "A copy of a list of lists that shares nothing with it (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/start-every-trial-from-a-fresh-copy-of-the-weights.json').write_text(text, encoding='utf-8')
print('written')
