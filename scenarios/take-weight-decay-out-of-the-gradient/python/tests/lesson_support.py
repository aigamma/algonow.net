"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the weights of a run found another way (the two averages worked
out again at every step from all the gradients so far), and gradients of
several kinds for the measurement."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "decoupled_decay"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SWEEP = {"sizes": [0.01, 0.04, 0.1, 0.4, 1.0, 4.0, 10.0], "seed": 6901, "runs": 200, "steps": 100}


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


def alternating(size, steps):
    """The gradients of the lesson: one size, with a change of sign at every step."""
    return [size if step % 2 == 1 else -size for step in range(1, steps + 1)]


def random_signs(rng, size, steps):
    """Gradients of one size whose sign is thrown like a coin at every step."""
    return [size if rng.random() < 0.5 else -size for _ in range(steps)]


def from_history(start, gradients, how, settings, anchor=0.0):
    """The weight after each step, another way. The lesson carries its two
    averages from step to step. Here nothing is carried but the weight: at
    every step each average is worked out again from all the gradients so
    far, as a sum in which a gradient that lies k steps back counts with
    the k-th power of the factor. `how` is "plain", "shipped", or
    "decoupled"; `settings` is (lr, decay, beta1, beta2, tiny)."""
    lr, decay, beta1, beta2, tiny = settings
    weight = start
    seen = []
    out = []
    for step, gradient in enumerate(gradients, start=1):
        seen.append(gradient + decay * weight if how == "shipped" else gradient)
        first = sum((1 - beta1) * beta1 ** (step - place) * value for place, value in enumerate(seen, start=1)) / (1 - beta1 ** step)
        second = sum((1 - beta2) * beta2 ** (step - place) * value * value for place, value in enumerate(seen, start=1)) / (1 - beta2 ** step)
        move = lr * first / (math.sqrt(second) + tiny)
        if how == "decoupled":
            weight = weight - lr * decay * (weight - anchor) - move
        else:
            weight = weight - move
        out.append(weight)
    return out
