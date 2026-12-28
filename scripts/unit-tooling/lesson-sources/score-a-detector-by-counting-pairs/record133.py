"""Run with the repository as the working directory."""
import json, pathlib
description = "At a threshold of 0.50 the worse of two detectors looked better. A worked Python example counts the pairs that each one orders rightly: the AUC."
record = {
  "slug": "score-a-detector-by-counting-pairs",
  "title": "Score a detector by the pairs it orders rightly, so that a comparison does not hang on one threshold",
  "pageTitle": "Score a detector by counting pairs",
  "description": description,
  "summary": "Orbit scores every ticket for urgency and pages a person when the score reaches a threshold. Two versions of the detector were compared at the threshold 0.50 by how many tickets each got right, and version A shipped, though the scores of version B are simply lower and it is the better one at a threshold of its own. A worked Python example counts, for every pair of an urgent ticket and one that is not, whether the urgent one has the higher score, with a tie as half: on twelve inline tickets version A is right for 10 at 0.50 and version B for 8, while A has 26.5 of 32 pairs in the right order and B has 31. Two truth values compared, a loop inside a loop, if and elif, two results from one function, a guard before a division, sorted and set, its exact output, an animation of both versions and their pairs, and one practice variation that counts only pairs inside a queue.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The AUC as a count: pairs of a positive and a negative in the right order, a tie as half",
    "Why a count at one threshold measures where the scores sit",
    "Two truth values compared with ==",
    "A loop inside a loop for every pair, with if and elif",
    "Two results from one function, and a guard before a division",
    "Only pairs inside a group (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-a-detector-by-counting-pairs.json').write_text(text, encoding='utf-8')
print('written')
