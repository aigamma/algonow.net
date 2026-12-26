"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the count of same labels made another way, and a seeded world of
canary checks: tickets of four kinds, a teacher that is not perfectly
repeatable, and a changed teacher that files one kind under another."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "canary_set"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
CLASSES = ["refund", "billing", "login", "order"]
SHARES = [0.4, 0.25, 0.2, 0.15]
RUN = {"seed": 10101, "checks": 2000, "steady": 0.95, "moved": 0.7}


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


def same_another_way(before, now):
    """The count of same labels another way: by the place in the lists."""
    assert len(before) == len(now)
    return sum(1 for place in range(len(before)) if before[place] == now[place])


def label(rng, kind, change=None, shares=None):
    """One label of the teacher for a ticket of this kind. A teacher gives the
    kind itself in 95 of 100 calls, and one of the other three otherwise. A
    changed teacher files tickets of the kind change[0] under change[1] in 7
    of 10 calls, and is the first teacher otherwise."""
    if change is not None and kind == change[0] and rng.random() < RUN["moved"]:
        return change[1]
    if rng.random() < RUN["steady"]:
        return kind
    return rng.choice([other for other in CLASSES if other != kind])


def checks(size, change=None, by_class=False, seed=RUN["seed"], count=RUN["checks"]):
    """Seeded canary checks: (the kinds of the tickets, their labels at the
    start, their labels today). The tickets are drawn by the shares of the
    kinds, or with the same number of each kind."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        kinds = [CLASSES[place % 4] for place in range(size)] if by_class else rng.choices(CLASSES, weights=SHARES, k=size)
        before = [label(rng, kind) for kind in kinds]
        now = [label(rng, kind, change) for kind in kinds]
        out.append((kinds, before, now))
    return out


def part(rng, size, change=None, shares=SHARES):
    """The labels of one part of a run: `size` tickets drawn by `shares`,
    each labeled once."""
    return [label(rng, kind, change) for kind in rng.choices(CLASSES, weights=shares, k=size)]
