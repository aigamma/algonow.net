"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent training loop that keeps no dictionary of state
(it is handed the weight, the velocity, and the list of steps to run, and
reads its learning rates from a table built another way), and seeded random
settings for a run."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "resume_checkpoint"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
NAMES = ("TARGET", "STEPS", "WARMUP", "PEAK", "MOMENTUM", "BATCH_NOISE")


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


def schedule(settings):
    """The learning rate of every step, as a table: the climb, and then the
    peak minus what has been taken off it so far."""
    steps, warmup, peak = settings["STEPS"], settings["WARMUP"], settings["PEAK"]
    table = [peak * (step + 1) / warmup for step in range(warmup)]
    table += [peak - peak * (step - warmup) / (steps - warmup) for step in range(warmup, steps)]
    return table


def replay(settings, weight, velocity, steps):
    """Apply the given steps, in order, to a weight and a velocity."""
    rates = schedule(settings)
    for step in steps:
        velocity = settings["MOMENTUM"] * velocity + 2 * (weight - settings["TARGET"]) + settings["BATCH_NOISE"][step]
        weight = weight - rates[step] * velocity
    return weight, velocity


def random_settings(rng):
    """The settings of another small run: its length, its schedule, its
    momentum, and the noise of its batches."""
    steps = rng.randint(8, 40)
    return {"TARGET": round(rng.uniform(-5, 5), 1), "STEPS": steps, "WARMUP": rng.randint(1, 5), "PEAK": round(rng.uniform(0.05, 0.3), 2),
            "MOMENTUM": round(rng.uniform(0.0, 0.9), 1), "BATCH_NOISE": [round(rng.uniform(-2, 2), 1) for _ in range(steps)]}
