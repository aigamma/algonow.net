"""Exploration for lesson 136: which check notices which kind of damage to a copy of 30 seeded shards."""
import random, sys, zlib
sys.path.insert(0, 'src')
from shard_manifest.solution import check, compared, manifest_of, read, write

LABELS = ["account", "billing", "export", "login", "refund", "shipping"]
WORDS = ["charged", "twice", "cannot", "reset", "my", "the", "invoice", "plan", "order", "late", "missing", "email", "password", "refund", "where", "is", "please", "help", "again", "today"]

def records(seed=13601, count=6000):
    rng = random.Random(seed)
    out = []
    for place in range(count):
        label = LABELS[place * len(LABELS) // count]
        words = []
        for _ in range(3 + int(rng.random() * 7)):
            words.append(WORDS[int(rng.random() * len(WORDS))])
        out.append(f"k{place:05d} {label} {' '.join(words)}")
    return out

KINDS = ["a shard is missing", "a shard arrives twice", "cut in the middle of a record", "cut at the end of a record", "one byte changed", "two shards under each other's names", "a record written twice", "an empty file"]

def damage(shards, kind, rng):
    arrived = dict(shards)
    names = sorted(shards)
    name = names[int(rng.random() * len(names))]
    data = shards[name]
    if kind == "a shard is missing":
        del arrived[name]
    elif kind == "a shard arrives twice":
        arrived[name + "-again"] = data
    elif kind == "cut in the middle of a record":
        while True:
            cut = 1 + int(rng.random() * (len(data) - 1))
            if data[cut - 1:cut] != b"\n":
                break
        arrived[name] = data[:cut]
    elif kind == "cut at the end of a record":
        ends = [place + 1 for place in range(len(data) - 1) if data[place:place + 1] == b"\n"]
        arrived[name] = data[:ends[int(rng.random() * len(ends))]]
    elif kind == "one byte changed":
        while True:
            place = int(rng.random() * len(data))
            if data[place:place + 1].isalpha():
                break
        other = b"x" if data[place:place + 1] != b"x" else b"y"
        arrived[name] = data[:place] + other + data[place + 1:]
    elif kind == "two shards under each other's names":
        second = names[(names.index(name) + 1 + int(rng.random() * (len(names) - 1))) % len(names)]
        arrived[name], arrived[second] = shards[second], shards[name]
    elif kind == "a record written twice":
        lines = data.split(b"\n")[:-1]
        line = lines[int(rng.random() * len(lines))]
        arrived[name] = data + line + b"\n"
    elif kind == "an empty file":
        arrived[name] = b""
    return arrived

def names_only(manifest, arrived):
    return sorted(set(manifest) ^ set(arrived))

def names_and_sizes(manifest, arrived):
    out = names_only(manifest, arrived)
    for name in manifest:
        if name in arrived and len(arrived[name]) != manifest[name]["bytes"]:
            out.append(name)
    return out

def with_sums(shards):
    """Every record with a check sum of its own at the end of its line."""
    out = {}
    for name, data in shards.items():
        lines = data.split(b"\n")[:-1]
        out[name] = b"".join(line + b" " + str(zlib.crc32(line)).encode() + b"\n" for line in lines)
    return out

def bad_records(arrived):
    """With a check sum in every record: the lines whose sum is not that of their text, a broken last line too."""
    bad = 0
    for name, data in arrived.items():
        lines = data.split(b"\n")
        if lines[-1] != b"":
            bad += 1
        for line in lines[:-1]:
            text, _, total = line.rpartition(b" ")
            if not total.isdigit() or zlib.crc32(text) != int(total):
                bad += 1
    return bad

if __name__ == "__main__":
    recs = records()
    shards = write(recs, 200)
    manifest = manifest_of(shards)
    summed = with_sums(shards)
    print("shards", len(shards), "records", len(recs), "bytes", sum(len(d) for d in shards.values()), "sizes", sorted(set(len(d) for d in shards.values()))[:3], "...", "distinct sizes", len(set(len(d) for d in shards.values())))
    for kind in KINDS:
        rng = random.Random(1361 + KINDS.index(kind))
        caught = {"names": 0, "sizes": 0, "rule": 0, "sums": 0}
        read_total, twice_total, changed_total, missing_total = 0, 0, 0, 0
        for trial in range(100):
            state = rng.getstate()
            arrived = damage(shards, kind, rng)
            caught["names"] += bool(names_only(manifest, arrived))
            caught["sizes"] += bool(names_and_sizes(manifest, arrived))
            caught["rule"] += bool(check(manifest, arrived))
            rng.setstate(state)
            caught["sums"] += bad_records(damage(summed, kind, rng)) > 0
            got = read(arrived)
            read_total += len(got)
        print(f"{kind:38s} names {caught['names']:3d} sizes {caught['sizes']:3d} rule {caught['rule']:3d} sums in records {caught['sums']:3d} | mean records read as shipped {read_total / 100:.1f} of {len(recs)}")
