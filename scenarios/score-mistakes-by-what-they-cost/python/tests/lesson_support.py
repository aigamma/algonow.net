"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the table and the cost made another way (from a full grid of the
queues, and ticket by ticket), and seeded tickets with chances that are right
on average."""
import itertools
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "mistake_cost"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8501, "tickets": 5000}
SHARE = {"outage": 0.06, "billing": 0.34, "question": 0.60}
CENTER = {"outage": (2.2, 0.4), "billing": (0.0, 2.2), "question": (0.0, 0.0)}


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


def confusion_another_way(truth, chosen, queues):
    """The table another way: every pair of queues, also the ones that
    never occur, with the number of tickets that have it."""
    pairs = list(zip(truth, chosen))
    return {pair: pairs.count(pair) for pair in itertools.product(queues, queues)}


def cost_another_way(truth, chosen, cost):
    """The cost another way: ticket by ticket, without a table."""
    return sum(cost[(true, queue)] for true, queue in zip(truth, chosen) if true != queue)


def tickets(count=RUN["tickets"], seed=RUN["seed"]):
    """Seeded tickets: 6 in 100 are outages, 34 billing, and 60 questions.
    Each has two measurements that lie around a point of its queue, and
    from them the exact chance of each queue. So the chances are right on
    average: of the tickets that get 0.3 for outage, 3 in 10 are outages."""
    rng = random.Random(seed)
    out = []
    names = list(SHARE)
    for _ in range(count):
        true = rng.choices(names, [SHARE[name] for name in names])[0]
        point = (rng.gauss(CENTER[true][0], 1.0), rng.gauss(CENTER[true][1], 1.0))
        weights = {name: SHARE[name] * math.exp(-((point[0] - CENTER[name][0]) ** 2 + (point[1] - CENTER[name][1]) ** 2) / 2) for name in names}
        whole = sum(weights.values())
        out.append({"true": true, "chances": {name: weights[name] / whole for name in names}})
    return out
