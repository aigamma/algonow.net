"""Run with the repository as the working directory."""
import json, pathlib
description = "Staff typed PTO and the handbook wrote it out, so the search found nothing. A worked Python example adds the long form from a glossary, as a phrase."
record = {
  "slug": "expand-query-abbreviations-from-a-glossary",
  "title": "Expand the abbreviations of a query from a glossary, so that a question finds the pages that write its words out",
  "pageTitle": "Expand query abbreviations from a glossary",
  "description": description,
  "summary": "Orbit's handbook search matches the words of a question against the words of each page. Staff type abbreviations such as PTO and SSO, and the handbook mostly writes them out, so a question with an abbreviation found nothing or found a page that shared another word. A worked Python example looks each typed word up in a glossary and adds its long form, which has to stand in the page as a phrase and counts half: ten inline pages and eight queries, a dictionary as a table, strip, not in on a list, a phrase inside a text, sorted with a key, its exact output, an animation of the pages found both ways, and one practice variation for a glossary with several long forms.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Query expansion from a glossary, with long forms as phrases",
    "A dictionary as a table, with in and square brackets",
    "strip, split, and join to match a phrase inside a text",
    "sorted with a key of two parts",
    "A loop inside a loop over a list of long forms (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/expand-query-abbreviations-from-a-glossary.json').write_text(text, encoding='utf-8')
print('written')
