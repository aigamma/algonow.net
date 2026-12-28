import json, pathlib
description = "A list of names kept weight decay off one model's normalization weights and matched none of them on the next. A worked Python example splits by shape."
record = {
  "slug": "weight-decay-groups-by-parameter-shape",
  "title": "Choose which parameters get weight decay by their shape, so a list of names from another model cannot miss the normalization weights",
  "pageTitle": "Weight decay groups by parameter shape",
  "description": description,
  "summary": "Orbit fine-tunes a small language model with a training script from an older project. The script holds a list of name pieces that get no weight decay: bias and LayerNorm.weight. The new model calls its normalization layers ln_1, ln_2, and ln_f, so the second piece matched no name, and three normalization weights were decayed at every step. Nothing failed and nothing was logged. A worked Python example makes the choice by shape: a parameter with two or more dimensions gets weight decay, and every other one does not. On a model of twelve parameters the list from the older project decays seven where the shape rule decays four, and decay alone would leave 55 percent of a mistaken weight after 20,000 steps. The example counts what each piece of the list matched, and checks that every parameter is in exactly one group. It uses a dictionary of tuples as shapes, len of a tuple, in for a piece of text, two lists built in one loop, list.count, raise ValueError with try and except, math.prod, and a power. Its exact output, an animation of both rules on the twelve parameters, and one practice variation that also spares the embeddings.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Shapes as tuples, and len to count dimensions",
    "in to look for a piece of text in a name",
    "One loop that builds two lists, returned as a pair",
    "A check that raises ValueError, and try with except to report it",
    "str.startswith to choose by the start of a name (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/weight-decay-groups-by-parameter-shape.json').write_text(text, encoding='utf-8')
print('written')
