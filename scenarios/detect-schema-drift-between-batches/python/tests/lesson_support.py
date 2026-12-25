"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a second implementation of the profile and the report (set
comprehensions and a Counter, written field first where the lesson goes record
first), and seeded random batches of records."""
import os
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "schema_drift"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
FIELDS = ["id", "text", "label", "score", "source", "channel", "ms", "tags"]


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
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


def oracle_profile(records, name=lambda value: type(value).__name__):
    """Field first: for every field that occurs, the type names of its values
    and the number of records that carry it."""
    fields = {field for record in records for field in record}
    types = {field: {name(record[field]) for record in records if field in record} for field in fields}
    counts = Counter(field for record in records for field in record)
    return types, dict(counts)


def oracle_drift(old_records, new_records, name=lambda value: type(value).__name__):
    old_types, _ = oracle_profile(old_records, name)
    new_types, new_counts = oracle_profile(new_records, name)
    return {
        "added": sorted(set(new_types) - set(old_types)),
        "removed": sorted(set(old_types) - set(new_types)),
        "retyped": sorted(field for field in set(old_types) & set(new_types) if old_types[field] != new_types[field]),
        "partial": sorted(field for field in new_types if new_counts[field] < len(new_records)),
    }


def random_value(rng):
    return rng.choice([lambda: "text", lambda: rng.randint(0, 9), lambda: rng.random() + 0.5, lambda: None,
                       lambda: rng.random() < 0.5, lambda: ["a"], lambda: {"k": 1}])()


def random_batch(rng):
    """One to six records over a random subset of the fields, each field with
    one or two kinds of value and sometimes missing."""
    fields = rng.sample(FIELDS, rng.randint(1, len(FIELDS)))
    makers = {field: [random_value(rng) for _ in range(rng.randint(1, 2))] for field in fields}
    records = []
    for _ in range(rng.randint(1, 6)):
        record = {field: rng.choice(makers[field]) for field in fields if rng.random() < 0.85}
        records.append(record)
    return records
