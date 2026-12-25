"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent pair builder (two index loops over the unsorted
list and exact fractions, where the lesson sorts and uses combinations), a
simulation of a teacher that is run again, and seeded random score tables."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "pair_mining"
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


def exact_pairs(scores, min_margin):
    """Every pair as a set of (query, better, worse, margin), built from two
    index loops and compared in exact fractions."""
    limit = Fraction(str(min_margin))
    found = set()
    for query, passages in scores.items():
        for first in range(len(passages)):
            for second in range(first + 1, len(passages)):
                one, other = passages[first], passages[second]
                if (-one[1], one[0]) > (-other[1], other[0]):
                    one, other = other, one                 # the higher score first; equal scores by id
                margin = Fraction(str(one[1])) - Fraction(str(other[1]))
                if margin >= limit:
                    found.add((query, one[0], other[0], float(margin)))
    return found


def reversals(scores, pairs, wobble, rng, rounds):
    """Score every passage again `rounds` times, each time moved by up to
    `wobble` either way, and count for each pair how often the worse passage
    comes out strictly ahead."""
    counts = [0] * len(pairs)
    for _ in range(rounds):
        again = {query: {name: score + rng.uniform(-wobble, wobble) for name, score in passages} for query, passages in scores.items()}
        for index, (query, better, worse, _) in enumerate(pairs):
            counts[index] += again[query][worse] > again[query][better]
    return counts


def random_scores(rng):
    """One to four queries with zero to seven passages each, scored in
    hundredths so that equal and nearly equal scores are common."""
    scores = {}
    number = 0
    for query in range(rng.randint(1, 4)):
        passages = []
        for _ in range(rng.randint(0, 7)):
            number += 1
            passages.append((f"p{number:02d}", rng.randint(0, 100) / 100))
        rng.shuffle(passages)
        scores[f"q{query}"] = passages
    return scores
