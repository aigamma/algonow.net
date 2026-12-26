"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a reader that takes a dotted column name and walks back into the
nested record to find the value (the opposite direction of the lesson's
function), a walk over a record that uses a stack and never calls itself, a
record with every list replaced by its length, CSV text read back into rows,
and seeded random nested records."""
import csv
import io
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "flat_records"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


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


def reach(record, name):
    """The value that a dotted column name points at, found by walking into
    the record one part at a time."""
    value = record
    for part in name.split("."):
        value = value[int(part)] if isinstance(value, list) else value[part]
    return value


def leaves(record):
    """Every plain value of a record with the names on the way to it, in the
    order of the record, found with a stack and no function that calls itself."""
    found = []
    stack = [((), record)]
    while stack:
        path, value = stack.pop()
        if isinstance(value, dict):
            stack.extend(reversed([(path + (key,), inner) for key, inner in value.items()]))
        elif isinstance(value, list):
            stack.extend(reversed([(path + (str(position),), inner) for position, inner in enumerate(value)]))
        else:
            found.append((".".join(path), value))
    return found


def with_lists_counted(value):
    """The same value with every list replaced by a dictionary that holds its length."""
    if isinstance(value, dict):
        return {key: with_lists_counted(inner) for key, inner in value.items()}
    if isinstance(value, list):
        return {"count": len(value)}
    return value


def read_back(text):
    """CSV text as a list of rows, every cell a string."""
    return list(csv.DictReader(io.StringIO(text)))


KEYS = ["id", "model", "usage", "cache", "tools", "name", "ms", "error", "meta", "tags"]
TEXTS = ["small", "large", "find_orders", "a, b", 'say "hi"', "two\nlines", "", "timeout"]


def random_value(rng, depth):
    roll = rng.random()
    if depth > 0 and roll < 0.3:
        return {key: random_value(rng, depth - 1) for key in rng.sample(KEYS, rng.randint(0, 3))}
    if depth > 0 and roll < 0.5:
        return [random_value(rng, depth - 1) for _ in range(rng.randint(0, 3))]
    return rng.choice([rng.randint(0, 5000), rng.choice(TEXTS), None, True, False, 0.5])


def random_record(rng):
    """A nested record: dictionaries and lists up to four levels deep, with
    numbers, texts that need quoting in CSV, None, and booleans at the ends."""
    return {key: random_value(rng, 3) for key in rng.sample(KEYS, rng.randint(1, 5))}
