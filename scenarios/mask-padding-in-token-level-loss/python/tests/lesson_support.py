"""Shared by the lesson's two test modules: run one file alone in an empty
directory, both means over exact fractions (computed from the ragged rows,
with no padding and no mask at all), and seeded random ragged batches."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "masked_loss"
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


def exact(rows):
    return [[Fraction(str(value)) for value in row] for row in rows]


def exact_token_mean(rows):
    """The mean over every value of the ragged rows: no padding, no mask."""
    values = [value for row in exact(rows) for value in row]
    return sum(values) / len(values)


def exact_mean_of_row_means(rows):
    """The mean of each non-empty row's own mean."""
    means = [sum(row) / len(row) for row in exact(rows) if row]
    return sum(means) / len(means)


def random_rows(rng):
    """One to five rows of zero to six losses in tenths from 0.0 to 3.0."""
    return [[rng.randint(0, 30) / 10 for _ in range(rng.randint(0, 6))] for _ in range(rng.randint(1, 5))]
