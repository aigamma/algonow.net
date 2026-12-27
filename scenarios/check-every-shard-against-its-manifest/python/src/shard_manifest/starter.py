"""Practice: change one behavior of the worked example.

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
import hashlib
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
            text += record + "\n"
        shards[f"shard-{start // per_shard:03d}"] = text.encode("utf-8")
    return shards


def manifest_of(shards):
    """The source again: for every shard its size in bytes, its number of
    records, and the SHA-256 of its bytes."""
    manifest = {}
    for name in sorted(shards):
        data = shards[name]
        manifest[name] = {"bytes": len(data), "records": data.count(b"\n"),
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


def check(manifest, arrived, hashed):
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


if __name__ == "__main__":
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
