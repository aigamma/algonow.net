import json, pathlib
description = "A summary with the right words in the wrong order scored 1.00 on word overlap. A worked Python example scores it with ROUGE-L, from a table of matches."
record = {
  "slug": "rouge-l-by-longest-common-subsequence",
  "title": "Score a summary by its longest common subsequence, so the right words in the wrong order do not get full marks",
  "pageTitle": "ROUGE-L by longest common subsequence",
  "description": description,
  "summary": "Orbit compares the summaries a model writes with reference summaries. The dashboard used word overlap, the share of words the two texts have in common, and a new model scored higher on it while its summaries read worse: it had the right words in the wrong order. A worked Python example scores a summary with ROUGE-L, from the longest common subsequence of the two lists of words, found with a table that is filled row by row. A summary that holds every word of the reference in a jumbled order scores 1.00 on word overlap and 0.40 on ROUGE-L. Over a thousand shuffles of the reference, word overlap is always 1.00, and ROUGE-L is 0.47 on average. A summary that swaps two nouns still scores 0.80, the same as a close and correct one: order is not meaning. It uses a list of lists as a table, two loops with one inside the other, an entry worked out from its neighbors, max, a negative index for the last entry, and a helper that two functions share. Its exact output, an animation of the table as it fills, and one practice variation that walks back through the table to name the words that matched.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 35,
  "skills": [
    "A table as a list of lists, built one row at a time",
    "Two loops, one inside the other, over rows and columns",
    "An entry worked out from its neighbors: above, to the left, and diagonal",
    "Negative indexes: the last entry of the last row",
    "A while loop that walks back through a table (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/rouge-l-by-longest-common-subsequence.json').write_text(text, encoding='utf-8')
print('written')
