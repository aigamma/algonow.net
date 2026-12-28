import json, pathlib
description = "An index job compared versions as text, so 1.9 beat 1.10 and the assistant quoted a replaced policy. A worked Python example compares them as numbers."
record = {
  "slug": "newest-version-of-each-document",
  "title": "Keep only the newest version of each document, so the assistant does not answer from a policy that was replaced",
  "pageTitle": "Newest version of each document",
  "description": description,
  "summary": "Orbit's help assistant answers from an index of policy documents, and a job keeps the highest version of each document for the index. The job compared versions as text, and as text 1.9 comes after 1.10. So when the refund policy reached version 1.10 with a shorter refund window, the index kept version 1.9, and the assistant went on quoting the old window. A worked Python example turns a version into a tuple of whole numbers and compares the tuples, part by part. Of five documents, two are in the index with an old version as shipped, and none with the tuples. On a thousand simulated version histories, text comparison picks an old version for 167, and for none of the 775 histories in which every part keeps its number of digits. It uses str.split, isdecimal and int, a tuple built from a list, the comparison of tuples, a dictionary that keeps the best entry for each key, and raise ValueError. Its exact output, an animation of the two comparisons, and one practice variation that counts only the versions that are in force today.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Why text orders versions wrongly, character by character",
    "A version as a tuple of whole numbers, compared part by part",
    "A dictionary that keeps the best entry for each key",
    "isdecimal before int, to refuse what is not a number",
    "Tuples as dictionary keys, and dates compared as text (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/newest-version-of-each-document.json').write_text(text, encoding='utf-8')
print('written')
