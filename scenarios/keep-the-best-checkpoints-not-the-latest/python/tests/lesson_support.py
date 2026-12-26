"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the steps to keep found another way (by taking the lowest loss
again and again), seeded random runs, and simulated fine-tuning runs whose
real loss falls, turns, and rises, and is measured with some noise."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "best_checkpoints"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SIMULATED = {"seed": 5101, "runs": 1000, "evaluations": 20, "every": 500, "noise": 0.02}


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


def steps_of(checkpoints):
    return [checkpoint["step"] for checkpoint in checkpoints]


def best_by_taking(checkpoints, keep):
    """The steps of the `keep` best checkpoints, found another way: take the
    lowest loss that is left, and of equal ones the earliest, again and
    again. Nothing is sorted. A loss that is not a number is never taken."""
    left = [checkpoint for checkpoint in checkpoints if not math.isnan(checkpoint["loss"])]
    taken = []
    while left and len(taken) < keep:
        low = min(checkpoint["loss"] for checkpoint in left)
        first = min(checkpoint["step"] for checkpoint in left if checkpoint["loss"] == low)
        taken.append(first)
        left = [checkpoint for checkpoint in left if checkpoint["step"] != first]
    return taken


def best_and_latest(checkpoints, keep):
    """What the rule should leave of everything that was ever saved: the
    best by taking, and the latest one, in the order of the steps."""
    steps = set(best_by_taking(checkpoints, keep))
    if checkpoints:
        steps.add(checkpoints[-1]["step"])
    return sorted(steps)


def random_run(rng, most=14, failed=0.0):
    """Up to `most` checkpoints at rising steps with losses from a small set,
    so that equal losses are common. With `failed` above zero, that share
    of the evaluations reports a loss that is not a number."""
    step = 0
    checkpoints = []
    for _ in range(rng.randint(0, most)):
        step += rng.choice([100, 250, 500])
        loss = float("nan") if rng.random() < failed else rng.choice([0.8, 0.9, 1.0, 1.0, 1.1, 1.1, 1.2, 1.3, 1.5])
        checkpoints.append({"step": step, "loss": loss})
    return checkpoints


def simulated_runs(seed=SIMULATED["seed"], runs=SIMULATED["runs"], evaluations=SIMULATED["evaluations"]):
    """For every run a list of checkpoints with the loss that the evaluation
    measured, and under "real" the loss the model has on fresh data. The
    real loss falls, turns at a point that differs from run to run, and
    rises as the model overfits. The measured loss is the real one with
    noise, as a loss from a finite evaluation set is."""
    rng = random.Random(seed)
    out = []
    for _ in range(runs):
        turn = rng.uniform(5, 16)
        depth = rng.uniform(0.5, 1.2)
        rise = rng.uniform(0.01, 0.05)
        checkpoints = []
        for number in range(1, evaluations + 1):
            real = 1.0 + depth * math.exp(-number / (turn / 3)) + rise * max(0.0, number - turn)
            measured = round(real + rng.gauss(0, SIMULATED["noise"]), 4)
            checkpoints.append({"step": number * SIMULATED["every"], "loss": measured, "real": round(real, 4)})
        out.append(checkpoints)
    return out


def left_at_the_end(checkpoints, keep, rule):
    """Save the checkpoints one after another, delete after every save what
    `rule` does not keep, and return the checkpoints that are left, with
    the most that were on disk at one time."""
    on_disk = []
    most = 0
    for checkpoint in checkpoints:
        on_disk.append(checkpoint)
        steps = rule(on_disk, keep)
        on_disk = [saved for saved in on_disk if saved["step"] in steps]
        most = max(most, len(on_disk))
    return on_disk, most


def lowest_by(checkpoints, name):
    """The checkpoint with the lowest value under `name`, the earliest of equal ones."""
    return min(checkpoints, key=lambda checkpoint: (checkpoint[name], checkpoint["step"]))
