"""Run with the repository as the working directory."""
import json, pathlib
description = "Five questions from one document are not five pieces of evidence. A worked Python example draws whole documents again, and the interval doubles in width."
record = {
  "slug": "resample-documents-not-questions-for-the-interval",
  "title": "Resample documents, not questions: put the interval around a benchmark accuracy by drawing again what was sampled",
  "pageTitle": "Resample documents, not questions",
  "description": description,
  "summary": "Orbit's benchmark has 40 questions, five from each of eight documents, and the questions of one document rise and fall together. The report that shipped drew the 40 questions again and again, each on its own, and its interval came out too narrow: the next benchmark fell outside it. A worked Python example resamples the unit that was sampled, whole documents with all their questions, and the interval nearly doubles in width. Eight inline documents, random.Random with a seed and a draw from random() alone, a loop in a loop, sum and len of a list of ones and zeros, the ends of an interval as places in a sorted list, its exact output, an animation of 2,000 resamples each way, and one practice variation for documents of different sizes.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Resampling the unit that was sampled: whole documents, each with all its questions",
    "random.Random with a seed, and a draw made from random() alone",
    "A loop in a loop that lays the lists of a dictionary end to end",
    "sum and len of a list of ones and zeros",
    "The ends of an interval as places in a sorted list",
    "Right answers over questions, and not the mean of the shares (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/resample-documents-not-questions-for-the-interval.json').write_text(text, encoding='utf-8')
print('written')
