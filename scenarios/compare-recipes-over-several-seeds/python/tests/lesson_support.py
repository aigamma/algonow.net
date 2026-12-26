"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the chance found another way (the groups chosen by a recursion,
and their means compared as exact fractions), and seeded runs of pairs of
recipes with a known difference."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "seed_spread"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7901, "pairs": 1000, "examples": 1000, "right": 800, "spread": 9}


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


def chance_another_way(first, second, ahead_only=False):
    """The chance another way. Every group of the size of the first
    recipe is chosen by a recursion that takes or leaves one run at a
    time, the means of the two groups are exact fractions, and their
    difference is compared with the difference of the two recipes.
    Returns (share as a fraction, the count, the number of splits)."""
    pooled = first + second
    size = len(first)
    target = Fraction(sum(second), len(second)) - Fraction(sum(first), len(first))
    counts = [0, 0]

    def take(place, group):
        if len(group) == size:
            rest = [pooled[index] for index in range(len(pooled)) if index not in group]
            difference = Fraction(sum(rest), len(rest)) - Fraction(sum(pooled[index] for index in group), size)
            counts[1] += 1
            if (difference >= target) if ahead_only else (abs(difference) >= abs(target)):
                counts[0] += 1
            return
        if place == len(pooled):
            return
        take(place + 1, group + [place])
        take(place + 1, group)

    take(0, [])
    return Fraction(counts[0], counts[1]), counts[0], counts[1]


def pairs(effect, seeds, count=RUN["pairs"], seed=RUN["seed"]):
    """`count` pairs of recipes with `seeds` runs each. A run is drawn
    around 800 right answers of 1,000 with a spread of 9, which is about
    the spread of the runs in the lesson, and the second recipe of every
    pair is `effect` answers better than the first."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        first = [round(rng.gauss(RUN["right"], RUN["spread"])) for _ in range(seeds)]
        second = [round(rng.gauss(RUN["right"] + effect, RUN["spread"])) for _ in range(seeds)]
        out.append((first, second))
    return out
