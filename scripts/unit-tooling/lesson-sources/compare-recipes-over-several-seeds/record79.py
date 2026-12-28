"""Run with the repository as the working directory."""
import json, pathlib
description = "One run of each recipe named a winner that another seed took back. A worked Python example runs five seeds and counts every split of the ten runs."
record = {
  "slug": "compare-recipes-over-several-seeds",
  "title": "Compare two training recipes over several seeds, so that the luck of one run is not taken for a better recipe",
  "pageTitle": "Compare recipes over several seeds",
  "description": description,
  "summary": "Orbit fine-tunes a ticket classifier, and every training recipe was trained and evaluated once, with the seed 0. The new recipe got 812 of 1,000 answers right where the old one got 798, and it shipped as the better one; with the seed 1 it was 1.8 points behind. A worked Python example takes five seeds for each recipe, shows the spread beside the mean, and counts in how many of the 252 splits of the ten runs the two groups are as far apart as the two recipes: three inline recipes, itertools.combinations, enumerate with in on a tuple, a gap kept as a whole number, three results from one function, its exact output, an animation of the runs and of every split, and one practice variation that asks whether a recipe is ahead.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Seed variance: several runs of each recipe, and the spread beside the mean",
    "itertools.combinations for every split of the pooled runs",
    "A gap kept as a whole number, so that a tie is a tie",
    "Three results from one function",
    "One direction: is the recipe ahead (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/compare-recipes-over-several-seeds.json').write_text(text, encoding='utf-8')
print('written')
