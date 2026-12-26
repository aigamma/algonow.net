"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the counts of a comparison found another way (from one flat list
with a verdict for every field of every record), seeded random extractions,
and two simulated extractors of which one fails in one field and the other
a little in every field."""
import collections
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "field_scores"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
EXTRACTORS = {"seed": 6101, "documents": 300, "fields": 8}
NAMES = [f"f{number}" for number in range(1, EXTRACTORS["fields"] + 1)]


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def verdicts(expected_records, extracted_records, fields):
    """One flat list with a verdict for every field of every record, found
    with sets: (place, field, 'right' | 'wrong' | 'missing'), and then
    (place, field, 'made up') for every field that no record expects."""
    flat = []
    for place, (want, got) in enumerate(zip(expected_records, extracted_records)):
        present = set(fields) & set(got)
        right = {field for field in present if got[field] == want[field]}
        for field in fields:
            flat.append((place, field, "right" if field in right else ("wrong" if field in present else "missing")))
        flat += [(place, field, "made up") for field in sorted(set(got) - set(fields))]
    return flat


def counts_another_way(expected_records, extracted_records, fields):
    """The table of by_field from the flat list of verdicts."""
    tally = collections.Counter((field, verdict) for place, field, verdict in verdicts(expected_records, extracted_records, fields))
    counts = {field: {name: tally[(field, name)] for name in ("right", "wrong", "missing")} for field in fields}
    return counts, sum(1 for place, field, verdict in verdicts(expected_records, extracted_records, fields) if verdict == "made up")


def shares_another_way(expected_records, extracted_records, fields):
    """Precision and recall from the flat list of verdicts."""
    flat = [verdict for place, field, verdict in verdicts(expected_records, extracted_records, fields)]
    right, extracted, wanted = flat.count("right"), len(flat) - flat.count("missing"), len(flat) - flat.count("made up")
    return (right / extracted if extracted else 0.0), (right / wanted if wanted else 0.0)


def random_extraction(rng, most=7):
    """Up to `most` records of four fields with values from a small set, and
    an extraction of them in which a field can be changed, left out, or
    joined by one that nobody expects."""
    fields = ["a", "b", "c", "d"]
    wanted, got = [], []
    for _ in range(rng.randint(0, most)):
        record = {field: rng.choice(["x", "y", "z"]) for field in fields}
        copy = {}
        for field in fields:
            chance = rng.random()
            if chance < 0.15:
                continue
            copy[field] = record[field] if chance < 0.75 else rng.choice(["x", "y", "z"])
        if rng.random() < 0.2:
            copy["extra"] = "q"
        wanted.append(record)
        got.append(copy)
    return wanted, got, fields


def simulated(seed, wrong_in, missing_in=None, made_up=0.0, documents=EXTRACTORS["documents"]):
    """Records of eight fields and one extractor's reading of them. `wrong_in`
    gives for each field the chance that it is read wrong, `missing_in` the
    chance that it is left out, and `made_up` the chance that a record gets
    a field that nobody expects."""
    rng = random.Random(seed)
    missing_in = missing_in or {}
    wanted, got = [], []
    for number in range(documents):
        record = {field: f"{field}-{number}" for field in NAMES}
        copy = {}
        for field in NAMES:
            if rng.random() < missing_in.get(field, 0.0):
                continue
            copy[field] = record[field] + "?" if rng.random() < wrong_in.get(field, 0.0) else record[field]
        if rng.random() < made_up:
            copy["note"] = "n"
        wanted.append(record)
        got.append(copy)
    return wanted, got


def focused(seed=EXTRACTORS["seed"]):
    """An extractor that fails in one field: f3 is wrong in 60 of a hundred
    records, f7 is left out in 15, and everything else is right."""
    return simulated(seed, {"f3": 0.60}, {"f7": 0.15}, made_up=0.05)


def scattered(seed=EXTRACTORS["seed"] + 1):
    """An extractor that fails a little everywhere: every field is wrong in
    10 of a hundred records."""
    return simulated(seed, {field: 0.10 for field in NAMES})
