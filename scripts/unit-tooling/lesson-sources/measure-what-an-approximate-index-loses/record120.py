"""Run with the repository as the working directory."""
import json, pathlib
description = "A vector index searched one cell and missed neighbors across its border. A worked Python example measures its recall against exact search."
record = {
  "slug": "measure-what-an-approximate-index-loses",
  "title": "Measure what an approximate index loses against exact search, and set its probes for a target recall",
  "pageTitle": "Measure what an approximate index loses",
  "description": description,
  "summary": "Orbit's help search finds the chunks whose vectors are nearest to a question. To be fast, its index sorts the chunks into cells around a few centers and measures only the cell of the question: one probe. That shipped as it came. But a chunk just across the border of a cell is never measured, so nearest chunks were missing from answers that looked fine, and nobody had counted how many. A worked Python example measures the index against exact search: for five queries and sixteen chunks, one probe finds nine of fifteen true neighbors, a recall of 0.60, and two probes reach 0.93, the smallest number that meets a target of 0.90. math.dist, a list of empty lists, pairs that sort by themselves, what two sets share, a return from inside a loop, an animation of the cells and of each search, and one practice variation for a cell that holds fewer chunks than a search asks for.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Recall of an approximate index against exact search, on a sample of real queries",
    "The smallest number of probes that reaches a target, since every probe is paid for on every search",
    "math.dist for the distance between two points of any number of coordinates",
    "A list of pairs of a distance and a name, sorted and sliced for the nearest",
    "What two sets share, counted for a share of neighbors found",
    "A search that goes on to the next cell while it has too few candidates (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/measure-what-an-approximate-index-loses.json').write_text(text, encoding='utf-8')
print('written')
