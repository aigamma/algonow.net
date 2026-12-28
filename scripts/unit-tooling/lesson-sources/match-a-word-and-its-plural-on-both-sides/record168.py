"""Run with the repository as the working directory."""
import json, pathlib
description = "A help search compared words as written, so refund never matched refunds. A worked Python example cuts plural endings for the query and the pages alike."
record = {
  "slug": "match-a-word-and-its-plural-on-both-sides",
  "title": "Match a word and its plural on both sides of a search, so that a question about a refund finds the page about refunds",
  "pageTitle": "Match a word and its plural on both sides",
  "description": description,
  "summary": "The help center of Orbit has a keyword search that gives the page with the most words of a question. A customer asks about a refund and the page says refunds, so the question finds a page by a small word like for, or it finds nothing. A worked Python example cuts the plural ending from a word with one function, and hands that same function to the search for the question and for every page. lower and split, endswith with a tuple of endings, a slice with a negative end, sets and the words that two sets share, and a function handed over as a value are explained. In a seeded search the right page was found for 3,575 of 10,000 queries with the words as written, and for 6,829 with the rule on both sides; on one side alone the rule found fewer than no rule. What the rule does with sixty real words, a rule of fourteen endings, and a match of words one letter apart are measured beside it. One practice variation cuts the ending es after ss and after x.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Cut a plural ending with one function, and read both sides of a search with it",
    "lower and split in a row, and split without an argument",
    "endswith with a tuple of endings, and a slice with a negative end",
    "Sets, and the words that two sets share",
    "A function handed over as a value",
    "The ending es cut after ss and after x (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/match-a-word-and-its-plural-on-both-sides.json').write_text(text, encoding='utf-8')
print('written')
