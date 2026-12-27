"""Shared by the lesson's tests: where the files are, how to run one alone,
seeded shards, eight kinds of damage that a copy can take, and three other
checks that the lesson is compared with. The lesson files do not import
this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile
import zlib

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "shard_manifest"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 6,000 records, sorted by one of six labels, written as 30
# shards of 200 records, and 800 copies of them: 100 for each of eight kinds
# of damage, each copy with one shard damaged at a seeded place. All of this
# is made up: it shows which check notices which kind of damage, and not how
# often a real copy goes wrong.
RUN = {"seed": 13601, "records": 6000, "per_shard": 200, "copies": 100}
LABELS = ["account", "billing", "export", "login", "refund", "shipping"]
WORDS = ["charged", "twice", "cannot", "reset", "my", "the", "invoice", "plan", "order", "late", "missing", "email", "password", "refund", "where", "is", "please", "help", "again", "today"]
KINDS = ["a shard is missing", "a shard arrives twice", "cut in the middle of a record", "cut at the end of a record", "one byte changed", "two shards under each other's names", "a record written twice", "an empty file"]


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


@functools.lru_cache(maxsize=None)
def records(seed=RUN["seed"], count=RUN["records"], wide=None):
    """The seeded records: a name, a label, and three to nine words; sorted by label, as the nightly job writes
    them. With `wide`, every record is cut or filled to that many characters, so that every shard has one size."""
    rng = random.Random(seed)
    out = []
    for place in range(count):
        words = []
        for _ in range(3 + int(rng.random() * 7)):
            words.append(WORDS[int(rng.random() * len(WORDS))])
        record = f"k{place:05d} {LABELS[place * len(LABELS) // count]} {' '.join(words)}"
        out.append(record if wide is None else record[:wide].ljust(wide, "."))
    return tuple(out)


def damaged(shards, kind, rng):
    """A copy of the shards with one shard damaged in the way that `kind` names, at a place that `rng` gives."""
    arrived, names = dict(shards), sorted(shards)
    name = names[int(rng.random() * len(names))]
    data = shards[name]
    if kind == "a shard is missing":
        del arrived[name]
    elif kind == "a shard arrives twice":
        arrived[name + "-again"] = data
    elif kind == "cut in the middle of a record":
        cut = 1 + int(rng.random() * (len(data) - 1))
        while data[cut - 1:cut] == b"\n":
            cut = 1 + int(rng.random() * (len(data) - 1))
        arrived[name] = data[:cut]
    elif kind == "cut at the end of a record":
        ends = [place + 1 for place in range(len(data) - 1) if data[place:place + 1] == b"\n"]
        arrived[name] = data[:ends[int(rng.random() * len(ends))]]
    elif kind == "one byte changed":
        place = int(rng.random() * len(data))
        while not data[place:place + 1].isalpha():
            place = int(rng.random() * len(data))
        arrived[name] = data[:place] + (b"x" if data[place:place + 1] != b"x" else b"y") + data[place + 1:]
    elif kind == "two shards under each other's names":
        other = names[(names.index(name) + 1 + int(rng.random() * (len(names) - 1))) % len(names)]
        arrived[name], arrived[other] = shards[other], shards[name]
    elif kind == "a record written twice":
        lines = data.split(b"\n")[:-1]
        arrived[name] = data + lines[int(rng.random() * len(lines))] + b"\n"
    elif kind == "an empty file":
        arrived[name] = b""
    else:
        raise ValueError(kind)
    return arrived


def copies(shards, kind, count=RUN["copies"]):
    """The seeded copies of one kind of damage: the same places for the same kind, whatever the shards hold."""
    rng = random.Random(RUN["seed"] + 10 + KINDS.index(kind))
    return [damaged(shards, kind, rng) for _ in range(count)]


def names_only(manifest, arrived):
    """A check of the names alone: the shards of the manifest that are not there, and the files that it does not have."""
    return sorted(set(manifest) ^ set(arrived))


def names_and_sizes(manifest, arrived):
    """A check that reads no byte: the names, and the size of every shard that is there."""
    return names_only(manifest, arrived) + sorted(name for name in manifest if name in arrived and len(arrived[name]) != manifest[name]["bytes"])


def with_sums(shards):
    """Another way to guard a shard: every record carries a check sum of its own text at the end of its line."""
    out = {}
    for name, data in shards.items():
        out[name] = b"".join(line + b" " + str(zlib.crc32(line)).encode("ascii") + b"\n" for line in data.split(b"\n")[:-1])
    return out


def bad_sums(arrived):
    """With a check sum in every record: the lines whose sum is not that of their text, and a last line that is cut."""
    bad = 0
    for data in arrived.values():
        lines = data.split(b"\n")
        bad += lines[-1] != b""
        for line in lines[:-1]:
            text, _, total = line.rpartition(b" ")
            bad += not total.isdigit() or zlib.crc32(text) != int(total)
    return bad
