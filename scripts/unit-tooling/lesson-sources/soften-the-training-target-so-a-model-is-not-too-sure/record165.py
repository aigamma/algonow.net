"""Run with the repository as the working directory."""
import json, pathlib
description = "A classifier trained on its labels alone came out surer than it was right. A worked Python example leaves a share of the target for all classes."
record = {
  "slug": "soften-the-training-target-so-a-model-is-not-too-sure",
  "title": "Soften the training target, so that a long run does not train a model to be sure of everything",
  "pageTitle": "Soften the target, so a model is not too sure",
  "description": description,
  "summary": "Orbit fine-tuned the classifier that routes support tickets and let the run go on while the training loss fell. The model came out far surer than it was right, since against a target that is all on the label the loss falls for as long as the model grows surer. A worked Python example spreads a soft share of the target over all the classes, so that the loss is lowest when the model says the target, and training comes to rest there. A list times a number, an item raised in place, a chained comparison, zip with strict, math.log and math.exp, enumerate, and an argument with a default are explained. A small classifier on seeded tickets was 15.4 points surer than it was right as shipped, 18.9 with a longer run, and 4.2 with the rule. Weight decay, stopping early on held-out tickets and a heat fitted afterwards are measured beside it, also with the same points in other units. One practice variation spreads the soft share by the share of each class.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Soften the training target: a soft share for all the classes, so that the loss has a lowest point",
    "A list times a number, and one item raised in place with +=",
    "A chained comparison that refuses a label below zero, which would count from the end of a list",
    "zip with strict=True, and math.log and math.exp with what they refuse",
    "enumerate, a loop that only counts, and an argument with a default",
    "A soft share spread by the share of each class (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/soften-the-training-target-so-a-model-is-not-too-sure.json').write_text(text, encoding='utf-8')
print('written')
