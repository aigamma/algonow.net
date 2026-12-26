"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a rerank written another way (it takes the best chunk again and
again in place of sorting), and seeded scores of a fast and a slow scorer for
a thousand chunks."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "wide_rerank"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7801, "chunks": 1000, "queries": 200, "related": 12, "noise_fast": 0.55, "noise_slow": 0.12}
WIDTHS = [5, 10, 20, 50, 100, 200, 1000]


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


def best_another_way(query, ids, score, count):
    """The `count` ids with the highest score, found by taking the best
    one again and again; of two ids with one score the earlier is taken."""
    scores = [score(query, one) for one in ids]
    left = list(range(len(ids)))
    out = []
    while left and len(out) < count:
        pick = max(left, key=lambda place: (scores[place], -place))
        out.append(ids[pick])
        left.remove(pick)
    return out


def rerank_another_way(query, ids, wide, keep, first, second):
    candidates = best_another_way(query, ids, first, wide)
    return best_another_way(query, candidates, second, keep), len(candidates)


def scores(seed=RUN["seed"]):
    """Seeded scores for 200 queries and 1,000 chunks. For every query one
    chunk is the answer, twelve others are related to it, and the rest are
    not. Each scorer sees that with noise: a lot of it for the fast one,
    little for the slow one. Returns (answers, fast, slow): the answer of
    each query, and for each scorer one list of scores for each query."""
    rng = random.Random(seed)
    answers, fast, slow = [], [], []
    for _ in range(RUN["queries"]):
        picked = rng.sample(range(RUN["chunks"]), RUN["related"] + 1)
        worth = [0.0] * RUN["chunks"]
        for chunk in picked[1:]:
            worth[chunk] = 0.5
        worth[picked[0]] = 1.0
        answers.append(picked[0])
        fast.append([value + rng.gauss(0, RUN["noise_fast"]) for value in worth])
        slow.append([value + rng.gauss(0, RUN["noise_slow"]) for value in worth])
    return answers, fast, slow
