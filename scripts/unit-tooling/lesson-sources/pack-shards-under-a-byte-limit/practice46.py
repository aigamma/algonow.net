import pathlib
pkg = pathlib.Path('scenarios/pack-shards-under-a-byte-limit/python/src/shard_packing')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index("LIMIT = 150"):solution.index("def pack_shipped(")]
packer = solution[solution.index("def pack(records, limit):"):solution.index("def ids_in(shard):")]
assert head.endswith('+ "\\n"\n\n\n') and packer.endswith("    return shards, too_big\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

Whoever downloads the shards wants to check what arrived. Write manifest:
one entry for each shard, with its name, the number of records in it, its
size in bytes, and the SHA-256 checksum of its bytes.

Hint: enumerate gives the number for the name, and
f"shard-{number:03d}.jsonl" writes it with three digits. A shard has one
newline byte for each record, so shard.count(b"\\n") is the number of
records. hashlib.sha256(shard).hexdigest() is the checksum, as 64
characters of text.

Expected: five entries. The first is shard-000.jsonl, with 2 records and
121 bytes.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import hashlib
import json
import sys

'''
answer_doc = '''"""Answer to the practice variation: manifest describes every shard by its
name, its records, its bytes, and the SHA-256 checksum of its bytes.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import hashlib
import json
import sys

'''
stub = '''def manifest(shards):
    """Your change goes here. As shipped the manifest is empty."""
    return []
'''
answer = '''# --- answer begins ---
def manifest(shards):
    """One entry for each shard: its name, the number of records in it,
    its size in bytes, and the SHA-256 checksum of its bytes."""
    entries = []
    for number, shard in enumerate(shards):
        entries.append({
            "name": f"shard-{number:03d}.jsonl",
            "records": shard.count(b"\\n"),
            "bytes": len(shard),
            "sha256": hashlib.sha256(shard).hexdigest(),
        })
    return entries
# --- answer ends ---
'''
main = '''def column(entries, key):
    """One value of every entry, as text with spaces between."""
    words = []
    for entry in entries:
        words.append(str(entry.get(key)))
    return " ".join(words) or "nothing"


if __name__ == "__main__":
    shards, too_big = pack(RECORDS, LIMIT)
    entries = manifest(shards)
    if len(entries) != len(shards):
        print(f"NOT OK: the manifest has one entry for each of the {len(shards)} shards; got {len(entries)} entries")
        sys.exit(1)
    if column(entries, "name") != "shard-000.jsonl shard-001.jsonl shard-002.jsonl shard-003.jsonl shard-004.jsonl":
        print(f"NOT OK: the names are shard-000.jsonl to shard-004.jsonl, in the order of the shards; got: {column(entries, 'name')}")
        sys.exit(1)
    if column(entries, "records") != "2 1 2 2 1" or column(entries, "bytes") != "121 69 136 130 52":
        print(f"NOT OK: the shards have 2 1 2 2 1 records and 121 69 136 130 52 bytes; got: {column(entries, 'records')} records and {column(entries, 'bytes')} bytes")
        sys.exit(1)
    for entry, shard in zip(entries, shards):
        if entry.get("sha256") != hashlib.sha256(shard).hexdigest():
            print(f"NOT OK: the checksum of {entry['name']} is the SHA-256 of its bytes, as 64 characters of text; got: {entry.get('sha256')}")
            sys.exit(1)

    print(f"{'name':<17}{'records':>7}{'bytes':>7}  sha256")
    for entry in entries:
        print(f"{entry['name']:<17}{entry['records']:>7}{entry['bytes']:>7}  {entry['sha256'][:12]}...")
    changed = shards[2].replace(b"3310", b"3311")       # one digit of an order number, changed on the way
    after = manifest([changed])[0]
    print(f"\\none digit of {entries[2]['name']} changed: still {after['records']} records and {after['bytes']} bytes, and the checksum starts {after['sha256'][:12]}, not {entries[2]['sha256'][:12]}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + head + packer + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + head + packer + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Shard packing lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
that the shards are whole lines, within the limit, and together exactly the
lines of the records, in order. tests/test_measurements.py holds the seeded
property checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "pack-shards-under-a-byte-limit"
version = "0.1.0"
description = "Pack JSON Lines records into shards that are measured in encoded bytes, so that none is over a limit in bytes: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
