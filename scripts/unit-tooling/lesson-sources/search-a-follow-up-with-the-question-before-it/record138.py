"""Run with the repository as the working directory."""
import json, pathlib
description = "A help chat searched each question alone, and follow-ups lost their topic. A worked Python example adds the question before at half the weight."
record = {
  "slug": "search-a-follow-up-with-the-question-before-it",
  "title": "Search a follow-up with the question before it, at half the weight, so that it keeps its topic",
  "pageTitle": "Search a follow-up with the question before it",
  "description": description,
  "summary": "Orbit's help chat searched each question of a conversation alone, so a follow-up such as \"Can I get them every month?\" brought back a usage report and a calendar, and not the page about invoices that the first question was about. A worked Python example searches with the last question and the one before it, and lets a word of the earlier question count half as much: of four inline questions over eight pages, 2 find their page as shipped and all 4 with the rule, and the question on a new topic keeps its page. A set of stop words, lower, split, and strip, a negative index, a slice that cannot fail, join, a division that gives a fraction, tuples that sort by their first part, its exact output, an animation of the scores page by page, and one practice variation in which every earlier question counts, each half as much as the one after it. Measured on 400 seeded conversations against the two questions as one text.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Give a search the question before a follow-up, at half the weight",
    "Why the whole conversation as one text loses a change of topic",
    "A negative index, and a slice that is empty and not an error",
    "Tuples that sort by their first part, then their second",
    "Stop words in a set, with lower, split, and strip",
    "Weights that halve through a conversation, with reversed (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/search-a-follow-up-with-the-question-before-it.json').write_text(text, encoding='utf-8')
print('written')
