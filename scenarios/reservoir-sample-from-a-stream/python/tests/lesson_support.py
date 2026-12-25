"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a random generator that writes down every draw, a generator that
plays back a script of draws, an independent replay of a reservoir from its
draws, and an exact count over every possible sequence of draws for a small
stream."""
import itertools
import os
import random
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "stream_sample"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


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


class Recording(random.Random):
    """A random generator that writes down every randrange it is asked for,
    as (bound, result)."""

    def __init__(self, seed):
        super().__init__(seed)
        self.draws = []

    def randrange(self, bound):
        result = super().randrange(bound)
        self.draws.append((bound, result))
        return result


class Scripted:
    """Plays back a list of results, and checks that each fits its bound."""

    def __init__(self, results):
        self.results = list(results)

    def randrange(self, bound):
        result = self.results.pop(0)
        assert 0 <= result < bound, (result, bound)
        return result


def replay(items, k, draws):
    """Which items a reservoir of k holds after the given draws, worked out
    backwards: a slot holds the last item that was written to it."""
    items = list(items)
    slots = {slot: slot for slot in range(min(k, len(items)))}          # slot -> position of the item in it
    for position, (bound, result) in zip(range(k, len(items)), draws):
        assert bound == position + 1
        if result < k:
            slots[result] = position
    return [items[slots[slot]] for slot in sorted(slots)]


def inclusion(count, k, sample):
    """For a stream of `count` items, the exact chance that each item, and
    each pair of items, is in a sample of k: every sequence of draws is
    played once, and all of them are equally likely."""
    bounds = [range(seen) for seen in range(k + 1, count + 1)]
    single = [0] * count
    pairs = {}
    total = 0
    for results in itertools.product(*bounds):
        total += 1
        chosen = sorted(sample(iter(range(count)), k, Scripted(results)))
        for item in chosen:
            single[item] += 1
        for pair in itertools.combinations(chosen, 2):
            pairs[pair] = pairs.get(pair, 0) + 1
    return [Fraction(times, total) for times in single], {pair: Fraction(times, total) for pair, times in pairs.items()}


def random_stream(rng):
    """A stream of labeled items of a random length, some labels rare."""
    labels = ["billing"] * 6 + ["bug"] * 4 + ["access", "outage"]
    return [(f"s{number:03d}", number, rng.choice(labels)) for number in range(rng.randint(0, 60))]
