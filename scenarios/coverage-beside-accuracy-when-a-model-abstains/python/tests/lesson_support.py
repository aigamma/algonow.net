"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the counts taken another way (each one by itself, over the
questions), seeded random answers, and one simulated model that answers
with a confidence and can be told to abstain below a threshold."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "abstain_scores"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 4901, "questions": 2000}
THRESHOLDS = (0.0, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99)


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


def counted(answers, gold):
    """The four counts, each taken by itself over the questions."""
    pairs = list(zip(answers, gold, strict=True))
    return {
        "answered": len([answer for answer, right in pairs if answer is not None]),
        "correct": len([answer for answer, right in pairs if answer is not None and answer == right]),
        "wrong": len([answer for answer, right in pairs if answer is not None and answer != right]),
        "abstained": len([answer for answer, right in pairs if answer is None]),
    }


def random_answers(rng, most=30):
    """Right answers to one to `most` questions, and the answers of a model
    that is sometimes right, sometimes wrong, and sometimes silent."""
    labels = ["refund", "login", "billing", "shipping"]
    gold = [rng.choice(labels) for _ in range(rng.randint(1, most))]
    silent, right = rng.random(), rng.random()
    answers = []
    for label in gold:
        if rng.random() < silent:
            answers.append(None)
        elif rng.random() < right:
            answers.append(label)
        else:
            answers.append(rng.choice([other for other in labels if other != label]))
    return answers, gold


def simulated_answers(seed=RUN["seed"], count=RUN["questions"]):
    """For every question the confidence of one model and whether its answer
    is right. The model is right about as often as it says: an answer with
    a confidence of 0.8 is right four times in five."""
    rng = random.Random(seed)
    rows = []
    for _ in range(count):
        confidence = round(rng.betavariate(5, 2), 3)
        rows.append((confidence, rng.random() < confidence))
    return rows


def at_threshold(rows, threshold):
    """The answers of the simulated model when it abstains below a
    threshold of confidence, and the right answers."""
    gold = ["yes"] * len(rows)
    answers = [None if confidence < threshold else ("yes" if right else "no") for confidence, right in rows]
    return answers, gold
