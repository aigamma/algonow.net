"""Run with the repository as the working directory."""
import json, pathlib
description = "A new class moved the number of every class, and stored examples changed their meaning. A worked Python example keeps each number in a map that only grows."
record = {
  "slug": "keep-the-number-of-each-class-in-a-map-that-only-grows",
  "title": "Keep the number of each class in a map that only grows, so that a stored example stays what it was",
  "pageTitle": "Keep each class number in a map that only grows",
  "description": description,
  "summary": "Orbit trains a model that sorts support tickets into classes, and every class has a number. The job that shipped made the numbers anew each week, from the classes of that week in the order of the alphabet. In the second week a new class, account, came first in the alphabet: every old class moved up by one, and all six stored examples of the first week read as another class. A worked Python example keeps the numbers in a dictionary that only grows: a class that the map knows keeps its number, a new class gets the next free one, and the map is saved beside the examples. A set and sorted, index, not in with a dictionary, its size as the next number, a function that changes the dictionary it is given, a list filled by place, zip with strict, json.dumps, its exact output, an animation of the twelve tickets under both ways, and one practice variation that retires a class without giving its number away. Measured on 200 seeded histories of ten weeks: 205,742 of 400,000 stored examples read as another class as shipped, and none with the rule.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "The number of a class is given once and kept: a new class gets the next free number, and no other number moves",
    "A set and sorted, and index: why numbers that are made anew from each batch move",
    "A dictionary as a map, not in, and its size as the next free number",
    "A function that changes the dictionary it is given, so that one map serves every batch",
    "A list filled by place, zip with strict=True, and json.dumps for a map that is saved",
    "A set of retired classes, so that a number that was given is never given again (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/keep-the-number-of-each-class-in-a-map-that-only-grows.json').write_text(text, encoding='utf-8')
print('written')
