"""Run with the repository as the working directory."""
import json, pathlib
description = "A run logged a first loss six times too high, and nobody knew. A worked Python example checks it against the logarithm of the number of classes."
record = {
  "slug": "know-the-loss-a-fresh-model-should-start-from",
  "title": "Know the loss a fresh model should start from, so that a first loss six times too high stops the run",
  "pageTitle": "Know the loss a fresh model should start from",
  "description": description,
  "summary": "Orbit fine-tuned a model to sort tickets into three classes, and the first loss in the log was 6.659: nobody knew that a fresh model should start at 1.099, the logarithm of the number of classes. A worked Python example works that number out before the run, computes the loss of the fresh model on one inline batch of six examples before any step, and stops when the two differ by more than a tenth: the loss as it shipped was a sum over the batch, 6.06 times too high, and as a mean it is 1.110. import math with exp and log, a list built in a loop, max and sum, a pair taken apart in the for line, a total and a mean, abs with a tolerance, a function that returns a word, its exact output, an animation of the six losses laid end to end beside their mean, and one practice variation for classes that are not equally common. Measured in the training of a small seeded classifier, with the faults that the check does not find.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The loss of a model that knows nothing: the logarithm of the number of classes",
    "Check the first loss before any step, within a tolerance on both sides",
    "Scores to chances with math.exp, and a loss with math.log",
    "A sum against a mean over a batch",
    "abs with a tolerance, and a function that returns a word",
    "The loss to expect when classes are not equally common (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/know-the-loss-a-fresh-model-should-start-from.json').write_text(text, encoding='utf-8')
print('written')
