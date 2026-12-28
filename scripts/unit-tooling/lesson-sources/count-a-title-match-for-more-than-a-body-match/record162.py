"""Run with the repository as the working directory."""
import json, pathlib
description = "A long page lost to a short note that mentions its title. A worked Python example counts a word of the title several times in one BM25 score."
record = {
  "slug": "count-a-title-match-for-more-than-a-body-match",
  "title": "Count a match in the title for more than a match in the body, so that the page that a query names comes first",
  "pageTitle": "Count a title match for more than a body match",
  "description": description,
  "summary": "Orbit's help search made one text of each page, its title and then its body, and scored it with BM25, which holds its length against a text. So for the query refund policy the long page with that title came second, behind a short note about orders that mentions refunds twice. A worked Python example writes the title into the text several times, so that a word of the title counts that many times and one score still judges the page. A list times a number, join, lower and split, count, a truth value added as a number, a dictionary with items, two values returned and taken apart, a set, sorted on pairs, zip and math.log are explained. On a seeded help center the page that a query named came first for 26 of 174 such queries as shipped and for all 174 with a weight of 10. Two scores that are added, the title alone, and a formula without length are measured beside it. One practice variation takes the fields and their weights from a dictionary.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A match in the title counts for more: write the title into the text several times, and keep one score",
    "BM25 in plain loops: a word is worth more when few texts have it, less each time it comes again, and less in a long text",
    "A list times a number, join, lower and split, and count",
    "Two values returned and taken apart, and sorted on pairs for an order with ties",
    "The weight is a dial: measure it on queries of more than one kind",
    "Fields and weights from a dictionary, with get for a field that a page lacks (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/count-a-title-match-for-more-than-a-body-match.json').write_text(text, encoding='utf-8')
print('written')
