"""Run with the repository as the working directory."""
import json, pathlib
description = "Stripped spaces and lower case counted five customers as ten. A worked Python example builds the key from one Unicode form, folded case, squeezed spaces."
record = {
  "slug": "normalize-text-before-using-it-as-a-key",
  "title": "Bring a text into one shape before it is used as a key, so that one name is one key however it was typed",
  "pageTitle": "Normalize text before using it as a key",
  "description": description,
  "summary": "Orbit splits its fine-tuning set by customer, and the name of the customer is typed in several tools. The key that shipped, outer spaces removed and lower case, counted five customers as ten: accents typed as characters of their own, a no-break space, a sharp s written as SS, and one character for three letters look the same on a screen and are not the same text. A worked Python example builds the key in three steps, one Unicode form, case folded, spaces squeezed: twelve inline names written with escapes, ascii to see what a text holds, normalize, casefold, split and join, its exact output, an animation of the groups after each step, and one practice variation that removes characters that cannot be seen.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A key for matching: one Unicode form, case folded, spaces squeezed",
    "Escapes and ascii, to see what a text holds",
    "unicodedata.normalize and casefold",
    "A function handed over as a value, and setdefault",
    "Removing characters that cannot be seen with replace (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/normalize-text-before-using-it-as-a-key.json').write_text(text, encoding='utf-8')
print('written')
