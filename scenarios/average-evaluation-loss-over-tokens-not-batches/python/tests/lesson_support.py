"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the mean loss of a token found another way (token by token, with
no weights at all), seeded random examples, and simulated evaluation sets in
which short examples have the higher loss."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "token_mean_loss"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SIMULATION = {"seed": 5701, "sets": 1_000, "examples": 200}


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


def token_by_token(examples):
    """The mean loss of a token found another way: write down the loss of
    every single token, and take the plain mean of that long list. No
    weights, no batches."""
    losses = []
    for tokens, loss in examples:
        losses += [loss] * tokens
    return math.fsum(losses) / len(losses)


def mean_of_examples(examples):
    """The plain mean of the examples' losses: every example counts once."""
    return math.fsum(loss for tokens, loss in examples) / len(examples)


def random_examples(rng, most=12):
    """Up to `most` examples whose tokens and losses come from small sets,
    so that equal lengths and equal losses are common."""
    return [(rng.choice([1, 2, 5, 5, 8, 20, 60, 200]), rng.choice([0.4, 1.0, 1.0, 1.5, 2.25, 3.0, 4.5]))
            for _ in range(rng.randint(1, most))]


def simulated_sets(seed=SIMULATION["seed"], sets=SIMULATION["sets"], examples=SIMULATION["examples"]):
    """Evaluation sets of `examples` examples each. An example has between 4
    and 512 tokens, short ones as likely as long ones on a scale of
    doublings. Its mean loss per token falls with its length, from about
    3.0 for a few tokens toward 1.6 for hundreds, with noise of 0.15: a
    short example gives the model little to go on. Each set is returned in
    the order of a loader that sorts by length, shortest first."""
    rng = random.Random(seed)
    out = []
    for _ in range(sets):
        one = []
        for _ in range(examples):
            tokens = round(4 * 2 ** rng.uniform(0, 7))
            loss = round(max(0.2, 1.6 + 1.5 * math.exp(-tokens / 40) + rng.gauss(0, 0.15)), 4)
            one.append((tokens, loss))
        out.append(sorted(one))
    return out
