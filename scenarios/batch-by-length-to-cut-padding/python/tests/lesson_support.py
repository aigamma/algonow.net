"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent padding count that really builds the padded rows
(where the lesson multiplies a batch's size by its width), an exhaustive
search over every way to split a small set into batches, and seeded random
lengths."""
import itertools
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "length_batches"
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


def flatten(batches):
    return [index for batch in batches for index in batch]


def padded_rows(batches, lengths):
    """Build every batch as real rows, one cell for each token position, with
    1 for a real token and 0 for padding, and count the cells. Returns
    (cells, ones, zeros)."""
    cells = ones = 0
    for batch in batches:
        rows = [[1] * lengths[index] for index in batch]
        widest = max(len(row) for row in rows)
        rows = [row + [0] * (widest - len(row)) for row in rows]
        assert all(len(row) == widest for row in rows)
        cells += sum(len(row) for row in rows)
        ones += sum(sum(row) for row in rows)
    return cells, ones, cells - ones


def splits(indexes, size):
    """Every way to split `indexes` into unordered batches of exactly `size`."""
    if not indexes:
        yield []
        return
    first, rest = indexes[0], indexes[1:]
    for companions in itertools.combinations(rest, size - 1):
        left = [index for index in rest if index not in companions]
        for others in splits(left, size):
            yield [[first, *companions]] + others


def least_padding(lengths, size):
    """The least padding of any split into batches of exactly `size`, found
    by trying them all, and how many splits there are."""
    assert len(lengths) % size == 0
    best = None
    count = 0
    for batches in splits(list(range(len(lengths))), size):
        count += 1
        padding = sum(len(batch) * max(lengths[index] for index in batch) for batch in batches) - sum(lengths)
        best = padding if best is None else min(best, padding)
    return best, count


def random_lengths(rng, count):
    """Token counts the way support tickets come: many short, a few long."""
    return [min(400, 5 + int(rng.expovariate(1 / 40))) for _ in range(count)]
