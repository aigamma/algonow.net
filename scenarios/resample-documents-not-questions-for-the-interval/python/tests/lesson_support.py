"""Shared by the lesson's two test modules: run one file alone in an empty
directory, resamples made another way (the same draws, then counted by hand),
and seeded benchmarks whose true accuracy is known, because the chance of a
right answer is set by the documents."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "cluster_bootstrap"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
# A document is found by the retriever or not, and its questions follow: these are the chances.
RUN = {"seed": 10301, "benchmarks": 200, "rounds": 200, "found": 0.75, "right_if_found": 0.92, "right_if_missed": 0.15}
TRUE_ACCURACY = RUN["found"] * RUN["right_if_found"] + (1 - RUN["found"]) * RUN["right_if_missed"]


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


def picks(rng, count, times):
    """The same draws as the lesson makes: `times` whole numbers from 0 to
    count - 1, each from one call of random()."""
    return [int(rng.random() * count) for _ in range(times)]


def by_question_another_way(documents, rounds, rng):
    """The scores of the resamples by question another way: all draws of a
    round at once, then the mean of the drawn answers."""
    answers = [result for results in documents.values() for result in results]
    return [sum(answers[pick] for pick in picks(rng, len(answers), len(answers))) / len(answers) for _ in range(rounds)]


def by_document_another_way(documents, rounds, rng):
    """The scores of the resamples by document another way: the drawn
    documents are laid end to end, and the mean of that long list is taken."""
    groups = list(documents.values())
    scores = []
    for _ in range(rounds):
        long = [result for pick in picks(rng, len(groups), len(groups)) for result in groups[pick]]
        scores.append(sum(long) / len(long))
    return scores


def benchmark(rng, documents=8, questions=5, together=True):
    """One seeded benchmark as the lesson holds it: a dictionary of documents
    with the results of their questions. With `together`, a document is found
    in 3 of 4 cases, and its questions are right in 92 of 100 cases when it is
    found and in 15 of 100 when it is missed. Without it, every question is
    right with the same chance, the true accuracy, whatever its document."""
    out = {}
    for number in range(documents):
        if together:
            chance = RUN["right_if_found"] if rng.random() < RUN["found"] else RUN["right_if_missed"]
        else:
            chance = TRUE_ACCURACY
        out[f"document {number}"] = [1 if rng.random() < chance else 0 for _ in range(questions)]
    return out


def benchmarks(documents=8, questions=5, together=True, seed=RUN["seed"], count=RUN["benchmarks"]):
    rng = random.Random(seed)
    return [benchmark(rng, documents, questions, together) for _ in range(count)]
