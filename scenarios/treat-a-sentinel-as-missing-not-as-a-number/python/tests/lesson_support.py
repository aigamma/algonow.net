"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the mean made another way (exact fractions over a filtered list),
and a seeded world of answers that users rate or leave without a rating."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "sentinel_missing"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 10001, "answers": 2000, "users": 8, "share": 0.4}
# The share of the users who rate, by the stars that they would give: unhappy users rate more often.
BY_MOOD = {1: 0.7, 2: 0.7, 3: 0.4, 4: 0.25, 5: 0.25}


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


def mean_another_way(ratings, sentinels=(-1,)):
    """The mean of the ratings that are present, as an exact fraction, and
    their count; (None, 0) when none is present."""
    present = [value for value in ratings if value not in sentinels]
    return (Fraction(sum(present), len(present)), len(present)) if present else (None, 0)


def shipped_another_way(ratings):
    """What shipped another way: an exact fraction over every exported value."""
    return Fraction(sum(ratings), len(ratings))


def world(seed=RUN["seed"], answers=RUN["answers"], users=RUN["users"], share=RUN["share"], by_mood=None, sentinels=(-1,)):
    """Seeded answers: (the stars of every user, had every one of them rated;
    the list as exported, with a sentinel for each user who did not rate).
    An answer has a quality between 1.5 and 5 stars, and each user gives that,
    more or less, as whole stars from 1 to 5. A user rates with the chance
    `share`, or with the chance that `by_mood` gives for their stars. With
    two sentinels, every second answer comes from the source that writes the
    second one, so the stars and the gaps are the same as with one sentinel."""
    rng = random.Random(seed)
    out = []
    for number in range(answers):
        quality = rng.uniform(1.5, 5.0)
        stars = [min(5, max(1, round(rng.gauss(quality, 0.8)))) for _ in range(users)]
        sentinel = sentinels[number % len(sentinels)]
        exported = [star if rng.random() < (share if by_mood is None else by_mood[star]) else sentinel for star in stars]
        out.append((stars, exported))
    return out
