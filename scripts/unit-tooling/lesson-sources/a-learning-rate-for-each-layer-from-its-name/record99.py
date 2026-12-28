"""Run with the repository as the working directory."""
import json, pathlib
description = "A script read the layer number from one character, so layers 10 and 11 trained at the rate of layer 1. A worked Python example reads the whole number."
record = {
  "slug": "a-learning-rate-for-each-layer-from-its-name",
  "title": "Give each layer its own learning rate, with the number of the layer read from its name as a whole number",
  "pageTitle": "A learning rate for each layer",
  "description": description,
  "summary": "Orbit fine-tunes a model of twelve layers and gives each layer 0.8 times the learning rate of the layer above it. The script that shipped read the number of a layer from one character of the name of a parameter, which was right for six layers; in this model, layers 10 and 11 were read as layer 1 and trained at about a tenth of their rate. A worked Python example splits the name at its dots and reads the third part as a whole number: fourteen inline names, a list built in a loop, a character of a text beside a part of it, split and int, startswith, raise ValueError for a name that is not known, a power with two stars, reversed and join, its exact output, an animation of both rates for every layer, and one practice variation that finds the number wherever it stands in a name.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A learning rate for each layer, lower toward the input",
    "split and int: a part of a name read as a whole number, where one character is one digit",
    "startswith, and raise ValueError for a name that is not known",
    "A power with two stars",
    "reversed and join for the output",
    "The first part of a name that is a whole number, with isdigit (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/a-learning-rate-for-each-layer-from-its-name.json').write_text(text, encoding='utf-8')
print('written')
