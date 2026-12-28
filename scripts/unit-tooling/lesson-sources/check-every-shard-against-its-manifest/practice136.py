"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/check-every-shard-against-its-manifest/python/src/shard_manifest')

top = '''import hashlib
import sys

# what the nightly job writes: twelve records, sorted by their label
RECORDS = ["t01 account", "t02 account", "t03 account", "t04 billing", "t05 billing",
           "t06 billing", "t07 login", "t08 login", "t09 login", "t10 refund",
           "t11 refund", "t12 refund"]
PER_SHARD = 3


def write(records, per_shard):
    """The source: the records as shards of bytes, one record a line. A
    name has three digits, so that the names sort as the shards come."""
    shards = {}
    for start in range(0, len(records), per_shard):
        text = ""
        for record in records[start:start + per_shard]:
            text += record + "\\n"
        shards[f"shard-{start // per_shard:03d}"] = text.encode("utf-8")
    return shards


def manifest_of(shards):
    """The source again: for every shard its size in bytes, its number of
    records, and the SHA-256 of its bytes."""
    manifest = {}
    for name in sorted(shards):
        data = shards[name]
        manifest[name] = {"bytes": len(data), "records": data.count(b"\\n"),
                          "sha256": hashlib.sha256(data).hexdigest()}
    return manifest


def copied(shards):
    """The copy of that night: one shard is missing, one stops in the
    middle of a record, one has a changed byte, and one arrives twice."""
    arrived = dict(shards)
    del arrived["shard-003"]
    arrived["shard-002"] = arrived["shard-002"][:15]
    arrived["shard-001"] = arrived["shard-001"].replace(b"t05 billing", b"t05 bulling")
    arrived["shard-000-again"] = arrived["shard-000"]
    return arrived


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A real shard is not 36 bytes long. It is a gigabyte, and a hash reads
every byte of it, where a name and a size cost nothing to look at. As the
file is written, check computes the hash of every shard that has the right
size, also when another shard is missing or too short and the copy has to
be made again anyway. Change check so that it looks at every name and
every size first, and computes no hash at all while one of those is wrong.
The list hashed is there to show which hashes were computed.

Expected: the copy of that night: 3 problems, and no hash was computed
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every name and every size first,
and no hash while one of those is wrong. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def check(manifest, arrived, hashed):
    """Your change goes here. As shipped: the name, the size, and the
    hash of one shard after another, and the name of every shard whose
    hash is computed is added to hashed. A list of what is wrong."""
    problems = []
    for name in sorted(manifest):
        if name not in arrived:
            problems.append(f"{name}: missing")
            continue
        data, entry = arrived[name], manifest[name]
        if len(data) != entry["bytes"]:
            problems.append(f"{name}: {len(data)} bytes where the manifest has {entry['bytes']}")
            continue
        hashed.append(name)
        if hashlib.sha256(data).hexdigest() != entry["sha256"]:
            problems.append(f"{name}: the right size, and another hash")
    for name in sorted(arrived):
        if name not in manifest:
            problems.append(f"{name}: not in the manifest")
    return problems


'''
answer = '''# --- answer begins ---
def check(manifest, arrived, hashed):
    """Every name and every size first. Only when all of those are right
    is the hash of every shard computed, and its name added to hashed. A
    list of what is wrong."""
    problems = []
    for name in sorted(manifest):
        if name not in arrived:
            problems.append(f"{name}: missing")
            continue
        data, entry = arrived[name], manifest[name]
        if len(data) != entry["bytes"]:
            problems.append(f"{name}: {len(data)} bytes where the manifest has {entry['bytes']}")
    for name in sorted(arrived):
        if name not in manifest:
            problems.append(f"{name}: not in the manifest")
    if problems:
        return problems
    for name in sorted(manifest):
        hashed.append(name)
        if hashlib.sha256(arrived[name]).hexdigest() != manifest[name]["sha256"]:
            problems.append(f"{name}: the right size, and another hash")
    return problems
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    shards = write(RECORDS, PER_SHARD)
    manifest = manifest_of(shards)
    night, hashed = copied(shards), []
    problems = check(manifest, night, hashed)
    if hashed:
        print(f"NOT OK: {len(hashed)} hashes were computed while a name or a size was wrong")
        sys.exit(1)
    if len(problems) != 3:
        print(f"NOT OK: three names and sizes are wrong that night; {len(problems)} were named")
        sys.exit(1)
    changed, hashed_again = dict(shards), []
    changed["shard-001"] = night["shard-001"]
    found = check(manifest, changed, hashed_again)
    if found != ["shard-001: the right size, and another hash"]:
        print(f"NOT OK: a changed byte must still be found; got {found} after "
              f"{len(hashed_again)} hashes")
        sys.exit(1)

    print(f"the copy of that night: {len(problems)} problems, and no hash was computed")
    for problem in problems:
        print(f"  {problem}")
    print(f"a copy with one changed byte: {len(found)} problem, after {len(hashed_again)} hashes")
    for problem in found:
        print(f"  {problem}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Shard manifest lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 30
seeded shards and 800 damaged copies of them. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "check-every-shard-against-its-manifest"
version = "0.1.0"
description = "A manifest with the size and the SHA-256 of every shard, written at the source, and a loader that checks names, sizes, and hashes before it reads a record: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
