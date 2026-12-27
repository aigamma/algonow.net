"""Check every shard against its manifest.

Orbit's training set is written every night as shards, files with one
record a line, and copied to the training machine. The loader that shipped
read every file that it found there. One night the copy went wrong in four
ways at once: a shard was missing, one stopped in the middle of a record,
one had a changed byte, and one arrived twice. The loader left out the
half record, as it leaves out any broken line, and the run trained on 10
records where the source had written 12. Nothing said so.

The rule: the job that writes the shards also writes a manifest, with the
size and the SHA-256 of every shard. The loader checks the names, then the
sizes, then the hashes, and reads no record until all of them are right.

Run alone: python solution.py
"""
import hashlib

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


def read(arrived):
    """What shipped: every file that is there is read. What stands after
    the last line break of a file is not a whole record, and is left out."""
    records = []
    for name in sorted(arrived):
        lines = arrived[name].decode("utf-8").split("\n")
        for line in lines[:-1]:
            records.append(line)
    return records


def check(manifest, arrived):
    """The rule: the names, then the size, then the hash of every shard.
    A list of what is wrong, empty when all is as the source wrote it."""
    problems = []
    for name in sorted(manifest):
        if name not in arrived:
            problems.append(f"{name}: missing")
            continue
        data, entry = arrived[name], manifest[name]
        if len(data) != entry["bytes"]:
            problems.append(f"{name}: {len(data)} bytes where the manifest has {entry['bytes']}")
        elif hashlib.sha256(data).hexdigest() != entry["sha256"]:
            problems.append(f"{name}: the right size, and another hash")
    for name in sorted(arrived):
        if name not in manifest:
            problems.append(f"{name}: not in the manifest")
    return problems


def load(manifest, arrived):
    """The loader with the rule: no record is read until the check finds
    nothing."""
    problems = check(manifest, arrived)
    if problems:
        raise ValueError(f"{len(problems)} problems with the shards, no record was read")
    return read(arrived)


def compared(got, records):
    """How many records of the source were read twice, how many were read
    with another text, and how many were not read at all. A record is
    known by its first word."""
    names = []
    for record in got:
        names.append(record.split()[0])
    twice, changed, missing = 0, 0, 0
    for record in records:
        name = record.split()[0]
        if names.count(name) > 1:
            twice += 1
        if name not in names:
            missing += 1
        elif record not in got:
            changed += 1
    return twice, changed, missing


if __name__ == "__main__":
    shards = write(RECORDS, PER_SHARD)
    manifest = manifest_of(shards)
    arrived = copied(shards)
    entry = manifest["shard-002"]
    print(f"the source wrote {len(shards)} shards with {len(RECORDS)} records, and a manifest")
    print(f"  shard-002: {entry['bytes']} bytes, {entry['records']} records, "
          f"sha256 {entry['sha256'][:12]}...")
    print(f"{len(arrived)} files arrived: {', '.join(sorted(arrived))}")
    print()
    got = read(arrived)
    twice, changed, missing = compared(got, RECORDS)
    print(f"as shipped: {len(got)} records are read, and nothing is said")
    print(f"  of the {len(RECORDS)} records of the source, {twice} are read twice, {changed} is "
          f"changed, and {missing} are missing")
    print("with the rule: no record is read")
    for problem in check(manifest, arrived):
        print(f"  {problem}")
    print(f"after a copy that went well: {len(load(manifest, shards))} records are read")

    assert len(got) == 10 and (twice, changed, missing) == (3, 1, 5), "what shipped trains on"
    assert len(check(manifest, arrived)) == 4, "the check names all four"
    assert check(manifest, shards) == [], "a copy that went well has no problem"
    assert read(shards) == RECORDS, "and gives the records back as they were written"
    assert len(arrived["shard-001"]) == manifest["shard-001"]["bytes"], "the size is unchanged"
    try:
        load(manifest, arrived)
        raise AssertionError("the loader must refuse this copy")
    except ValueError:
        pass
    print("OK")
