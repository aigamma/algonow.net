"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the stopping rule in an independent formulation (a list of record
epochs found by scanning ahead, where the lesson keeps a running best and a
counter), and seeded random loss curves."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "early_stopping"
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


def by_records(losses, patience, min_delta=0.0):
    """The same rule written as a list of record epochs: the next record is
    the first later epoch that beats the last record by more than min_delta,
    and it only counts if it comes no more than `patience` epochs after it.
    The run ends `patience` epochs after the last record, or with the list."""
    records = []
    threshold = float("inf")
    start = 0
    while True:
        ahead = [index for index in range(start, len(losses)) if losses[index] < threshold - min_delta]
        if not ahead or (records and ahead[0] - records[-1] > patience):
            break
        records.append(ahead[0])
        threshold = losses[ahead[0]]
        start = ahead[0] + 1
    if not records:
        raise ValueError("no epoch set a best loss")
    last = records[-1]
    return {"keep": last + 1, "loss": losses[last], "epochs_run": min(len(losses), last + 1 + patience)}


def counted(values):
    """An iterator over the values, and a list that grows as they are read."""
    read = []

    def feed():
        for value in values:
            read.append(value)
            yield value

    return feed(), read


def random_curve(rng):
    """One to twenty losses: a falling trend that turns up at a random epoch,
    with noise, rounded to two decimals so that equal losses occur."""
    length = rng.randint(1, 20)
    turn = rng.randint(1, length)
    curve = []
    level = rng.uniform(0.8, 1.2)
    for epoch in range(1, length + 1):
        level += -rng.uniform(0.0, 0.08) if epoch <= turn else rng.uniform(0.0, 0.05)
        curve.append(round(max(0.05, level + rng.uniform(-0.04, 0.04)), 2))
    return curve
