"""Run with the repository as the working directory."""
import json, pathlib
description = "A reply with a euro sign reached the customer with marks in it. A worked Python example decodes a stream with one decoder that keeps unfinished bytes."
record = {
  "slug": "decode-a-stream-without-breaking-a-character",
  "title": "Decode a stream without breaking a character, so that a reply with accents does not arrive with holes",
  "pageTitle": "Decode a stream without breaking a character",
  "description": description,
  "summary": "Orbit's gateway passes the reply of the model on to the browser while it arrives, as bytes, and a read from the network ends where it ends. The gateway that shipped turned each read into text on its own, so when a read ended inside a euro sign of three bytes, the customer saw marks for bytes that could not be read; replies in English were never touched, so nobody saw it. A worked Python example gives the whole stream one decoder, which keeps the bytes of an unfinished character until the next read and raises an error when the stream ends inside one. A character written as its number, encode and decode, a slice of bytes, errors='replace', codecs.getincrementaldecoder and final=True, except with a name and its reason, !r in an f-string and ascii(), its exact output, an animation with a cell for every byte, and one practice variation that turns a bad byte into one mark. Measured on 3,000 seeded replies: 479 of 1,000 with accents arrived damaged as shipped, and all arrived whole with the rule, with never more than three bytes waiting.",
  "track": "serving",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "One decoder for a whole stream keeps the bytes of an unfinished character until the next read",
    "A text and its bytes are not as long as each other: encode, decode, and a slice of bytes",
    "codecs.getincrementaldecoder, and final=True to say that the stream is over",
    "errors='replace' writes a mark for bytes that cannot be read, and strict raises UnicodeDecodeError with a reason",
    "!r in an f-string and ascii() for output that prints on any terminal",
    "A mark for a bad byte and a text of its own for the end of the stream (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]), len(record["slug"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/decode-a-stream-without-breaking-a-character.json').write_text(text, encoding='utf-8')
print('written')
