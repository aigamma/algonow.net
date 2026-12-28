"""Run with the repository as the working directory."""
import json, pathlib
description = "Calibration error picked a model that says 0.30 for every ticket. A worked Python example scores a probability by its squared distance from what happened."
record = {
  "slug": "score-a-probability-with-the-brier-score",
  "title": "Score a probability with the Brier score, so that neither a flat model nor a sure one wins",
  "pageTitle": "Score a probability with the Brier score",
  "description": description,
  "summary": "Orbit has three candidate models that give every ticket a probability that it is urgent, and the script that picks one took the smallest calibration error: the model that says 0.30 for every ticket, which cannot tell one ticket from another. A worked Python example charges each probability the square of its distance from what happened and takes the mean, the Brier score: 0.223 for the flat model, 0.163 for a bold one that says 0.99 or 0.01, and 0.108 for a careful one, though the last two make the same calls. A list repeated with * and joined with +, zip with strict=True, two truth values compared, a dictionary of lists with setdefault, ** for a square, a function passed by its name, min as a default argument, math.isclose in place of ==, its exact output, an animation with a square for what each ticket costs, and one practice variation that measures skill against saying the share. Measured on 300 seeded evaluations: the calibration error picked the flat model 298 times, and the Brier score picked the careful one every time.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The Brier score: the mean of the squared distance between a probability and what happened, and lower is better",
    "Why one probability for every ticket can win a calibration error, and why accuracy cannot see how sure a model is",
    "A list repeated with * and joined with +, and zip with strict=True",
    "Two truth values compared and added as a number, and a dictionary of lists with setdefault",
    "A function passed by its name, min as a default argument, and math.isclose in place of == for two scores that tie",
    "Skill against saying the share of urgent tickets for every ticket (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-a-probability-with-the-brier-score.json').write_text(text, encoding='utf-8')
print('written')
