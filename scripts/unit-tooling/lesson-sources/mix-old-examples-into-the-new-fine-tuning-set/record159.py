"""Run with the repository as the working directory."""
import json, pathlib
description = "A model trained on new tickets alone forgot what an old word meant. A worked Python example mixes one old example in after every two new ones."
record = {
  "slug": "mix-old-examples-into-the-new-fine-tuning-set",
  "title": "Mix old examples into the new fine-tuning set, so that the model does not forget what it knew",
  "pageTitle": "Mix old examples into the new fine-tuning set",
  "description": description,
  "summary": "Orbit routes tickets with a small model of words that was trained on the tickets of its old product. When a new product was launched, the model was trained further on a week of new tickets alone, in which the word refund stands in complaints about shipping, and it unlearned that refund means billing: old customers who asked for a refund were sent to shipping. A worked Python example trains a model of words three ways and mixes one old ticket in after every two new ones, the old ones taken in turn. Pairs taken apart in a loop, get with a fallback, a copy with dict, a list with one item in front, math.exp, enumerate with start=1, % and //, two truth values that differ, a sign in an f-string, its exact output, an animation with a bar for the score of every ticket, and one practice variation that takes up the old tickets where the last round stopped. Measured on 100 seeded worlds: of 1,114 old tickets that hang on the word, the model read 119 after the new tickets alone, 796 with the mix, and 1,027 with as many old tickets as new ones.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Old examples mixed into a new fine-tuning set keep what the model knew, in proportion to how many are mixed in",
    "A model of words as a dictionary: get with a fallback, and the weight of every ticket under the empty word",
    "A copy with dict, and a list with one item in front",
    "enumerate with start=1, % and // for every second place and the next in turn",
    "Test on the old examples before and after: the loss shows nowhere else",
    "A start, so that each round takes up the old examples where the last one stopped (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/mix-old-examples-into-the-new-fine-tuning-set.json').write_text(text, encoding='utf-8')
print('written')
