"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the best possible score found by trying every order of the
judged pages (where the lesson sorts them), an independent form of the
discounted sum, and seeded random pools of judged pages with rankings."""
import itertools
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "graded_ranking"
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


def discounted(grades):
    """The discounted sum of gains, written with a natural logarithm."""
    return math.fsum((2 ** grade - 1) * math.log(2) / math.log(rank + 2) for rank, grade in enumerate(grades))


def best_by_trying(judged, k):
    """The largest discounted sum that any order of the judged pages reaches in its first k places."""
    return max(discounted(order[:k]) for order in itertools.permutations(judged.values()))


def score_by_trying(ranking, judged, k):
    """nDCG at k with the best possible ranking found by trying every order."""
    return discounted([judged.get(page, 0) for page in ranking[:k]]) / best_by_trying(judged, k)


def random_case(rng):
    """A pool of four to seven judged pages with at least one that is
    relevant, and a ranking of five to eight pages that mixes pages of the
    pool with pages nobody judged."""
    pool = {f"p{number}": rng.choice([0, 0, 1, 1, 2]) for number in range(rng.randint(4, 7))}
    pool[rng.choice(sorted(pool))] = rng.choice([1, 2])
    pages = sorted(pool) + [f"u{number}" for number in range(rng.randint(0, 3))]
    rng.shuffle(pages)
    return pool, pages[:rng.randint(5, 8)]
