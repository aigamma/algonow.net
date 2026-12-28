"""Run with the repository as the working directory."""
import json, pathlib
description = "One empty summary made a metric look as if it agreed with people: 0.82. A worked Python example correlates the ranks, where one outlier cannot carry it."
record = {
  "slug": "check-a-metric-against-people-by-rank-not-by-value",
  "title": "Check an automatic metric against the ratings of people by rank, so that one output far out does not look like agreement",
  "pageTitle": "Check a metric against people by rank",
  "description": description,
  "summary": "Orbit trusted an automatic metric for summaries because its correlation with the ratings of people was 0.82 on twelve summaries. One of the twelve was empty, the metric and the people both put it at the very bottom, and without it the correlation is -0.10. A worked Python example replaces each value by its rank, lets equal values share the mean of their ranks, and correlates the ranks: 0.10. Twelve inline summaries as a dictionary of pairs, three running sums in one loop, a square root, a guard that returns None, pairs sorted by their first part, a while loop inside a while loop for a run of equal values, its exact output, an animation in which every summary moves from its values to its ranks, and one practice variation that leaves each summary out in turn.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Rank correlation: a metric checked against the ratings of people by order",
    "Ranks with ties: equal values share the mean of their ranks",
    "Three running sums in one loop over zip, and math.sqrt",
    "Pairs of a value and its place, sorted by the value",
    "A while loop inside a while loop, for a run of equal values",
    "One item left out with two slices, from two lists alike (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/check-a-metric-against-people-by-rank-not-by-value.json').write_text(text, encoding='utf-8')
print('written')
