"""Run with the repository as the working directory."""
import json, pathlib
description = "A keyword score past ten was added to a similarity under one, so search kept the keyword order. A worked Python example scales each list before the sum."
record = {
  "slug": "scale-scores-before-adding-two-rankings",
  "title": "Bring two scores to one scale before adding them, so the larger one does not decide alone",
  "pageTitle": "Scale two scores before adding them",
  "description": description,
  "summary": "Orbit's help search ranks chunks by the sum of a keyword score and a vector similarity. The keyword score runs past ten and the similarity stays under one, so the sum that shipped was the keyword order, and a chunk that only the vector search had found stood at the bottom. A worked Python example brings each list to the scale from 0 to 1 and adds then: seven inline chunks, get with a default, a set of the names of two dictionaries, min and max of the values, a guard before a division, its exact output, an animation of both sums, and one practice variation that adds any number of lists with weights.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Min-max scaling of a list of scores",
    "dict.get with a default for a missing key",
    "A set of the names of two dictionaries",
    "A guard before a division",
    "zip with strict=True over lists and weights (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/scale-scores-before-adding-two-rankings.json').write_text(text, encoding='utf-8')
print('written')
