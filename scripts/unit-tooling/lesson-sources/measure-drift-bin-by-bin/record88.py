"""Run with the repository as the working directory."""
import json, pathlib
description = "Traffic changed to short and long prompts, the mean stayed put, and no alert fired. A worked Python example compares the two sets bin by bin."
record = {
  "slug": "measure-drift-bin-by-bin",
  "title": "Measure drift bin by bin, so that a change that leaves the mean in place is seen",
  "pageTitle": "Measure drift bin by bin",
  "description": description,
  "summary": "Orbit watches the length of the prompts that reach its model, and alerts when the mean of a live day is more than 10% from the mean of the training data. Then the traffic changed to many short questions and many long ones: the mean stayed where it was, and the alert stayed silent. A worked Python example puts both sets into the same bins and adds up the population stability index: counts of 2,000 and 200 prompts inline, a dictionary of counts, a mean with weights, bisect for the bin, zip over two lists, a floor for an empty bin, percent formats, its exact output, an animation of the two means and the five bins, and one practice variation for a feature with names, where a name that only the live data has must count.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "The population stability index: shares in bins, and a sum over the bins",
    "A dictionary of counts, with items and values",
    "bisect_right for the bin of a value",
    "zip over two lists, and over a list beside itself",
    "Percent formats",
    "The union of the keys of two dictionaries (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/measure-drift-bin-by-bin.json').write_text(text, encoding='utf-8')
print('written')
