"""Run with the repository as the working directory."""
import json, pathlib
description = "A loader ignored bytes that were not UTF-8, so accented letters vanished without a word. A worked Python example decodes strictly and counts what fails."
record = {
  "slug": "decode-bytes-strictly-and-count-what-is-not-utf-8",
  "title": "Decode bytes strictly, and count what is not UTF-8",
  "pageTitle": "Decode strictly, and count the rest",
  "description": description,
  "summary": "Orbit's support tickets come as bytes from two helpdesks: a new one that writes UTF-8 and an old one that writes Windows-1252. The loader that shipped read everything as UTF-8 with errors ignored, so every accented letter and euro sign of the old helpdesk vanished without a word. A worked Python example reads each record strictly as UTF-8, reads one that fails with the second known encoding, sets aside one that fits neither, and counts each kind. Seven inline records as bytes, decode and UnicodeDecodeError, try with except and pass in a loop over encodings, None as a result and as a key, ascii() for output that prints anywhere, its exact output, an animation that marks every dropped byte, and one practice variation that skips a byte order mark at the start of a file.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "Strict decoding: bytes that are not UTF-8 raise an error and do not vanish",
    "Bytes and text: decode with an encoding, and UnicodeDecodeError",
    "try, except, and pass in a loop that tries encodings in order",
    "None as a result, and as a key of a dictionary of counts",
    "ascii() for output that prints the same on every console",
    "utf-8-sig to skip a byte order mark at the start of a file (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/decode-bytes-strictly-and-count-what-is-not-utf-8.json').write_text(text, encoding='utf-8')
print('written')
