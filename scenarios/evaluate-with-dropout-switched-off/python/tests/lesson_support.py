"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the score of an example found another way (the inputs that stay
are chosen first, as a list of yes and no), and a seeded checkpoint with
2,000 validation examples."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "eval_mode"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8101, "examples": 2000, "inputs": 32, "noise": 1.6, "step": 0.12}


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


def stays(count, rate, rng):
    """Which of `count` inputs stay: one random number for each, in order."""
    return [rng.random() >= rate for _ in range(count)]


def score_another_way(weights, inputs, rate, kept):
    """The score another way: the inputs that stay are named beforehand,
    and each term is weight times input over the share that stays."""
    return sum(weight * value / (1 - rate) for weight, value, keep in zip(weights, inputs, kept) if keep)


def checkpoint(seed=RUN["seed"]):
    """A seeded checkpoint and its validation set: 32 weights, and 2,000
    examples whose label is the sign of a noisy score, so that the model
    is right for most of them and wrong for some. Returns the weights,
    the examples, and a second checkpoint that is a small step away."""
    rng = random.Random(seed)
    weights = [rng.gauss(0, 1) for _ in range(RUN["inputs"])]
    examples = []
    for _ in range(RUN["examples"]):
        inputs = [rng.gauss(0, 1) for _ in range(RUN["inputs"])]
        clean = sum(weight * value for weight, value in zip(weights, inputs))
        examples.append((inputs, 1 if clean + rng.gauss(0, RUN["noise"]) * len(weights) ** 0.5 / 4 > 0 else 0))
    other = [weight + rng.gauss(0, RUN["step"]) for weight in weights]
    return weights, examples, other
