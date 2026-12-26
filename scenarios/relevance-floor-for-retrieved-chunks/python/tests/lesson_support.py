"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the selection written another way (it filters first and sorts
afterwards, with no loop that stops), seeded random scores, and simulated
questions against an index of 200 chunks, of which it is known which chunks
are about each question."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "relevance_floor"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 4801, "questions": 5000, "index": 200, "covered": 0.7}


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


def best_first(scores):
    """Chunks with their scores, the highest score first and equal scores
    in the order of their names: two sorts, each of which keeps the order
    of what it finds equal."""
    pairs = sorted(scores.items(), key=lambda pair: pair[0])
    return sorted(pairs, key=lambda pair: pair[1], reverse=True)


def reaching_the_floor(scores, k, floor, ratio=0.0):
    """The selection written another way: first everything that reaches the
    floor, and `ratio` times the best score, is kept, then that is put in
    order, and then it is cut to k."""
    best = max(scores.values(), default=0.0)
    passing = {chunk: score for chunk, score in scores.items() if score >= floor and score >= ratio * best}
    return best_first(passing)[:max(k, 0)]


def random_scores(rng, most=12):
    """Up to `most` chunks with scores of two decimals between 0 and 1, of
    which several are often the same."""
    return {f"x{number:02d}": rng.choice([0.0, 0.05, 0.2, 0.34, 0.35, 0.36, 0.5, 0.5, 0.62, 0.8, 0.8, 1.0, round(rng.random(), 2)]) for number in range(rng.randint(0, most))}


def clipped(value):
    return max(0.0, min(1.0, round(value, 3)))


def simulated_questions(seed=RUN["seed"], count=RUN["questions"], covered=RUN["covered"], index=RUN["index"]):
    """Questions against an index of 200 chunks. About seven in ten are
    covered by it: one to three chunks are about the question, and score
    as relevant chunks do. The others have no such chunk. Every other chunk
    scores as noise does."""
    rng = random.Random(seed)
    questions = []
    for number in range(count):
        relevant = set()
        if rng.random() < covered:
            relevant = set(rng.sample(range(index), rng.randint(1, 3)))
        scores = {}
        for chunk in range(index):
            if chunk in relevant:
                scores[f"c{chunk:03d}"] = clipped(rng.gauss(0.62, 0.13))
            else:
                scores[f"c{chunk:03d}"] = clipped(rng.gauss(0.18, 0.07))
        questions.append({"id": f"q{number:04d}", "scores": scores, "relevant": {f"c{chunk:03d}" for chunk in relevant}})
    return questions
