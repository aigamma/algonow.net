"""Run with the repository as the working directory."""
import json, pathlib
description = "A report said 0 of 6 extracted invoices were right, and could not say which field failed. A worked Python example scores every field by itself."
record = {
  "slug": "score-an-extraction-field-by-field",
  "title": "Score a structured extraction field by field, so that the report says which field to fix",
  "pageTitle": "Score an extraction field by field",
  "description": description,
  "summary": "Orbit's extractor reads invoices and returns a record of five fields for each. The report that shipped counted a record as right only when every field matched and said 0 of 6, a number that cannot tell one wrong field from five and names no field to fix. A worked Python example gives every field its own verdict, right, wrong, or missing, and counts them for each field: six inline records, two dictionaries compared, a dictionary of dictionaries, a set less another, a guard before a division, its exact output, an animation of the grid, and one practice variation that compares a total as a number.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Right, wrong, and missing for every field of a record",
    "A dictionary of dictionaries for the counts",
    "A set less another: the fields nobody expects",
    "Precision and recall over fields, with a guard before dividing",
    "Compare an amount as a number, with try and except (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/score-an-extraction-field-by-field.json').write_text(text, encoding='utf-8')
print('written')
