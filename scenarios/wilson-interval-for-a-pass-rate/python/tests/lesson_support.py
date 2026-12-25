"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the two ends of a Wilson interval found by bisection on the
equation the interval solves (where the lesson uses the closed formula), the
exact chance that an interval holds the true rate, summed over every result
an eval can have, and a seeded simulation of many small evals."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "pass_rate_interval"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SIMULATION = {"seed": 1201, "runs": 10000, "trueRate": 0.95}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=120)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def roots(passed, total, z=1.96):
    """The two true rates at which `passed` of `total` sits exactly z standard
    errors away from them: the roots of (rate - p)^2 = z^2 * p * (1 - p) / total,
    found by bisection. The Wilson interval is the range between them."""
    rate = passed / total

    def gap(p):
        return (rate - p) ** 2 - z * z * p * (1 - p) / total

    def bisect(inside, outside):                         # gap(inside) <= 0 <= gap(outside)
        for _ in range(200):
            middle = (inside + outside) / 2
            if gap(middle) <= 0:
                inside = middle
            else:
                outside = middle
        return (inside + outside) / 2

    return bisect(rate, 0.0), bisect(rate, 1.0)


def coverage(interval, total, rate):
    """The chance that the interval computed from an eval of `total` cases
    holds the true `rate`: the binomial chance of every count the eval can
    come out with, added up over the counts whose interval holds it."""
    chance = 0.0
    for passed in range(total + 1):
        low, high = interval(passed, total)
        if low <= rate <= high:
            chance += math.comb(total, passed) * rate ** passed * (1 - rate) ** (total - passed)
    return chance


def simulate(total, seed=SIMULATION["seed"], runs=SIMULATION["runs"], rate=SIMULATION["trueRate"]):
    """How many of `runs` simulated evals of `total` cases come out with each
    number of passes, when every case passes with chance `rate`."""
    rng = random.Random(seed)
    histogram = Counter()
    for _ in range(runs):
        histogram[sum(1 for _ in range(total) if rng.random() < rate)] += 1
    return {passed: histogram[passed] for passed in sorted(histogram)}


def holds(interval, histogram, total, rate=SIMULATION["trueRate"]):
    """In how many of the simulated evals the interval holds the true rate."""
    count = 0
    for passed, evals in histogram.items():
        low, high = interval(passed, total)
        if low <= rate <= high:
            count += evals
    return count
