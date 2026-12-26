"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the shares and the index made another way, the largest gap between
two cumulative distributions (a rival of the index), and seeded days of live
prompt lengths of three kinds: like the training data, changed with the same
mean, and moved as a whole."""
import bisect
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "bin_drift"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8801, "training": 5000, "day": 200, "days": 1000, "center": 220, "spread": 100}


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


def shares_another_way(values, edges):
    """The shares another way: a value belongs to the bin whose number is
    the count of the edges that it has reached."""
    counts = [0] * (len(edges) + 1)
    for value in values:
        counts[sum(1 for edge in edges if value >= edge)] += 1
    return [count / len(values) for count in counts]


def psi_another_way(expected_shares, actual_shares, floor=0.001):
    """The index another way: the sum of two relative entropies, one in
    each direction."""
    one = [max(share, floor) for share in expected_shares]
    other = [max(share, floor) for share in actual_shares]
    forward = sum(now * math.log(now / before) for before, now in zip(one, other))
    backward = sum(before * math.log(before / now) for before, now in zip(one, other))
    return forward + backward


def largest_gap(ordered, values):
    """The largest gap between the cumulative distributions of two sets,
    the first one handed over sorted: the statistic of Kolmogorov and
    Smirnov for two samples."""
    gap = 0.0
    live = sorted(values)
    for place, value in enumerate(live):
        below = bisect.bisect_left(ordered, value) / len(ordered)
        up_to = bisect.bisect_right(ordered, value) / len(ordered)
        gap = max(gap, abs(up_to - (place + 1) / len(live)), abs(below - place / len(live)))
    return gap


def gap_limit(first, second):
    """The gap that two samples of one distribution exceed about one time
    in twenty."""
    return 1.36 * math.sqrt((first + second) / (first * second))


def length(rng, center, spread):
    """One prompt length in tokens: a bell around a center, at least 1."""
    return max(1, round(rng.gauss(center, spread)))


def training(seed=RUN["seed"]):
    """The lengths of 5,000 training prompts."""
    rng = random.Random(seed)
    return [length(rng, RUN["center"], RUN["spread"]) for _ in range(RUN["training"])]


def day(rng, kind, size=RUN["day"]):
    """The lengths of the live prompts of one day. `same` is like the
    training data; `two_groups` has short questions and long ones with the
    same mean; `longer` has every prompt 30 tokens longer."""
    if kind == "same":
        return [length(rng, RUN["center"], RUN["spread"]) for _ in range(size)]
    if kind == "two_groups":
        return [length(rng, 100, 45) if rng.random() < 0.5 else length(rng, 340, 60) for _ in range(size)]
    if kind == "longer":
        return [length(rng, RUN["center"] + 30, RUN["spread"]) for _ in range(size)]
    raise ValueError(kind)


def counts_of(values):
    """Some lengths as the lesson holds them: a dictionary from a length
    to the number of prompts of that length."""
    counts = {}
    for value in values:
        counts[value] = counts.get(value, 0) + 1
    return counts


def nearest_rank(values, percent):
    """The value at a percentile by nearest rank."""
    ordered = sorted(values)
    rank = max(1, -(-percent * len(ordered) // 100))
    return ordered[rank - 1]
