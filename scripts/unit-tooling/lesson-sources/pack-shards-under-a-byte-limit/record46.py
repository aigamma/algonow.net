import json, pathlib
description = "Shards measured in characters were larger in bytes once tickets were not in English, and the upload refused them. A worked Python example packs by bytes."
record = {
  "slug": "pack-shards-under-a-byte-limit",
  "title": "Pack records into shards under a limit in bytes, so text that is not English does not overflow a limit that was counted in characters",
  "pageTitle": "Pack shards under a limit in bytes",
  "description": description,
  "summary": "Orbit exports training records as JSON Lines in shards, and the store takes files of up to a fixed number of bytes. The packer that shipped measured a shard with len of its text, which counts characters, so shards of French, German, Spanish, and Japanese tickets were larger than they looked, and the upload refused them. A worked Python example measures every line after encoding it, starts a new shard when the next line would not fit, and reports a record that is over the limit by itself. For nine tickets and a limit of 150 bytes, 3 of 5 shards are over the limit as shipped, one of them with 114 characters and 152 bytes, and none of 5 when measured in bytes. In a simulated export of 20,000 tickets with a limit of 65,536 bytes, 62 of 63 shards are over the limit as shipped, the largest by 13%, and by 128% when the tickets arrive market by market. It uses str.encode, len of bytes against len of text, a loop that starts a new group when the next item would not fit, continue, json.dumps with ensure_ascii and sort_keys, and bytes.splitlines. Its exact output, an animation of both packings, and one practice variation that writes a manifest with a SHA-256 checksum for each shard.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Text against bytes: str.encode, and len of each",
    "A loop that starts a new group when the next item would not fit, and adds the last group after it",
    "continue for an item that is handled apart",
    "json.dumps with ensure_ascii and sort_keys, one record on a line",
    "A SHA-256 checksum of bytes with hashlib (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/pack-shards-under-a-byte-limit.json').write_text(text, encoding='utf-8')
print('written')
