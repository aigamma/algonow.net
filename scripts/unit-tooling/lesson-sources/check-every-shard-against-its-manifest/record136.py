"""Run with the repository as the working directory."""
import json, pathlib
description = "A copy lost a shard, cut one, and changed a byte, and the loader read it all. A worked Python example checks names, sizes, and hashes before a record."
record = {
  "slug": "check-every-shard-against-its-manifest",
  "title": "Check every shard against its manifest, so that a copy that went wrong is refused before a record is read",
  "pageTitle": "Check every shard against its manifest",
  "description": description,
  "summary": "Orbit's training set is written every night as shards and copied to the training machine, and the loader that shipped read every file that it found. One night a shard was missing, one stopped in the middle of a record, one had a changed byte, and one arrived twice: the loader left out the half record and trained on 10 records where the source had written 12, with 3 twice, 1 changed, and 5 missing. A worked Python example has the source write a manifest with the size and the SHA-256 of every shard, and a loader that checks names, sizes, and hashes and reads no record until all are right: it names all four problems. Text and bytes, a number with three digits, a dictionary of dictionaries, hashlib, a slice of bytes, continue and elif, raise and try, its exact output, an animation of the source and the copy, and one practice variation that computes no hash while a name or a size is wrong.",
  "track": "data-pipelines",
  "language": "python",
  "status": "draft",
  "difficulty": "foundation",
  "durationMinutes": 25,
  "skills": [
    "A manifest written at the source: the size and the SHA-256 of every shard",
    "Check names, then sizes, then hashes, and read nothing until all are right",
    "Text and bytes: encode, decode, len, and a slice of bytes",
    "hashlib.sha256 and hexdigest",
    "Names with three digits, so that they sort as the numbers do",
    "The cheap checks first (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/check-every-shard-against-its-manifest.json').write_text(text, encoding='utf-8')
print('written')
