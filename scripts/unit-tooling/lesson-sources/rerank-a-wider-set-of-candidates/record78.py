"""Run with the repository as the working directory."""
import json, pathlib
description = "The best five of a fast scorer often missed the answer. A worked Python example passes ten to a slow scorer, keeps its best five, and counts the reads."
record = {
  "slug": "rerank-a-wider-set-of-candidates",
  "title": "Rerank a wider set of candidates, so that a slow and careful scorer sees the answer that a fast one ranked low",
  "pageTitle": "Rerank a wider set of candidates",
  "description": description,
  "summary": "Orbit's help search scores every chunk of the documentation with a fast count of shared words and hands the best five to the model. A slower scorer judges far better, but it cannot read every chunk, so an answer in other words than the question was often not among the five. A worked Python example takes a wider set from the fast scorer, lets the slow scorer read only those, keeps its best five, and counts what that costs: sixteen inline chunks and four queries, a function handed over as a value, sorted with a key, the order that a sort keeps for equal items, two results from one function, its exact output, an animation of one query through both stages, and one practice variation that measures what the first stage passes on.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Two-stage retrieval: a wide first stage and a rerank",
    "A function handed over as a value",
    "sorted with a key, and the order of equal items",
    "Two results from one function: a list and its cost",
    "The recall of the first stage as a ceiling (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/rerank-a-wider-set-of-candidates.json').write_text(text, encoding='utf-8')
print('written')
