"""Run with the repository as the working directory."""
import json, pathlib
description = "An evaluation loss moved from 2.03 to 2.43 when only the batch size changed. A worked Python example weights every batch mean by its tokens."
record = {
  "slug": "average-evaluation-loss-over-tokens-not-batches",
  "title": "Average the evaluation loss over tokens, not over batches",
  "pageTitle": "Average the loss over tokens, not batches",
  "description": description,
  "summary": "Orbit evaluates every checkpoint of its fine-tuned model on a held-out set. The loop that shipped averaged the mean loss of each batch, so a batch of short examples counted as much as a batch of long ones, and the reported loss moved when only the batch size changed. A worked Python example weights every batch by its tokens and divides once, at the end: ten inline examples, range with a step, a slice that may run past the end, two running sums, an error for a set without tokens, its exact output, an animation of the batches as bars, and one practice variation that takes perplexity from the mean loss of a token.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "The mean loss of a token: weight each batch by its tokens",
    "range with a step, and a slice for each batch",
    "Two running sums and one division at the end",
    "raise ValueError when there is nothing to average",
    "Perplexity from the mean loss, not from batch perplexities (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/average-evaluation-loss-over-tokens-not-batches.json').write_text(text, encoding='utf-8')
print('written')
