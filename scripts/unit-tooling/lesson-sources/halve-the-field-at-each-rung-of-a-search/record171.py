"""Run with the repository as the working directory."""
import json, pathlib
description = "A sweep that picks the learning rate by the loss after one epoch names the fastest start. A worked Python example halves the field at each rung."
record = {
  "slug": "halve-the-field-at-each-rung-of-a-search",
  "title": "Halve the field at each rung of a search, so that a fast start does not decide it",
  "pageTitle": "Halve the field at each rung of a search",
  "description": description,
  "summary": "Orbit searches the learning rate of a fine-tune over eight settings. To save epochs, the search that shipped ran each for 1 epoch and let the leader run on alone: a large learning rate starts fastest, and here it ended third. A worked Python example ranks the field at rungs after 1, 2, 4 and 8 epochs and lets the better half go on at each, for 20 epochs where every trial to the end costs 64. A list of pairs that sorts by its first part, a slice with whole-number division, a while loop that ends from inside, three values returned at once, and default arguments are explained. On 1,000 seeded searches over made-up learning curves the leader after 1 epoch ended 0.042 above the lowest loss and the rule 0.009; with its first rung after 2 epochs the rule matched every trial to the end for half the epochs. Three settings in full did as well as the rule, and the median stopping rule is measured too. One practice variation ranks a loss that is not a number behind every number.",
  "track": "fine-tuning",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Rank a field of trials at rungs and let the better half go on",
    "A list of pairs sorted by its first part, and by its second on a tie",
    "A slice of the better half with whole-number division, and max to keep one",
    "A while loop that ends from inside, and min to stop at the last epoch",
    "Three values returned and taken apart, and default arguments set by name",
    "A loss that is not a number ranked behind every number (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/halve-the-field-at-each-rung-of-a-search.json').write_text(text, encoding='utf-8')
print('written')
