"""Run with the repository as the working directory."""
import json, pathlib
description = "A search with one slip of the finger found no page. A worked Python example reads a word that the index lacks as the closest word it has, above a bar."
record = {
  "slug": "read-a-misspelled-query-word-as-the-closest-index-word",
  "title": "Read a misspelled query word as the closest index word, so that one slip of the finger still finds the page",
  "pageTitle": "Read a misspelled query word as the closest word",
  "description": description,
  "summary": "Orbit's help center has a keyword search that finds the pages with every word of a search. The search that shipped looked each word up as it was typed: a customer who typed refnud policy got no page at all. A worked Python example reads a word that the index does not have as the closest word that it has, with difflib.get_close_matches and a bar of 0.80, never changes a word that the index has, and leaves a word with no close word as it is, so a search for opera still finds nothing. A dictionary of sets with setdefault, get with a fallback and the & of two sets, is None, get_close_matches with n and cutoff, a default argument, continue, SequenceMatcher for the count itself, its exact output, an animation with a bar for each close word, and one practice variation that asks when two words are equally close. Measured on 300 seeded pages: none of 2,000 searches with one slip found a page as shipped, and 1,821 did with the rule; at the bar of 0.60 that difflib has by default, 740 of 1,000 words that no page has were read as a word.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A word that the index does not have is read as the closest word that it has, above a bar, and a known word is never changed",
    "A dictionary of sets with setdefault, and the & of two sets for the pages that have every word",
    "difflib.get_close_matches with n and cutoff: a list, the closest first, and empty when none is close enough",
    "A default argument, is None, and continue",
    "difflib.SequenceMatcher for the count itself, which depends on the order of the two words",
    "Both of two equally close words, with a slice that never fails on a short list (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/read-a-misspelled-query-word-as-the-closest-index-word.json').write_text(text, encoding='utf-8')
print('written')
