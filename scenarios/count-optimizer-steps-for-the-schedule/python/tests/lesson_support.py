"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a training loop that is walked one micro-batch at a time and
counts the steps the optimizer takes (where the lesson computes the count),
an independent form of the schedule, and seeded random runs."""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "step_count"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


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


def walk(examples, batch_size, accumulate, epochs, drop=False):
    """Walk a training loop one micro-batch at a time. Returns the number of
    optimizer steps, the number of micro-batches that were used, and the
    sizes of the last micro-batch and of the last group of an epoch. With
    `drop`, a short micro-batch and an incomplete group are thrown away."""
    steps = used = 0
    last_batch = last_group = 0
    for _ in range(epochs):
        pending = 0
        for start in range(0, examples, batch_size):
            size = min(batch_size, examples - start)
            if drop and size < batch_size:
                break
            used += 1
            last_batch = size
            pending += 1
            if pending == accumulate:
                steps += 1
                last_group = pending
                pending = 0
        if pending and not drop:
            steps += 1
            last_group = pending
    return steps, used, last_batch, last_group


def cosine_share(step, total, warmup):
    """The schedule after its warmup in another form: the square of the
    cosine of half the angle."""
    return math.cos(math.pi * (step - warmup) / (total - warmup) / 2) ** 2


def random_run(rng):
    """A small run: up to 400 examples, micro-batches of up to 17, groups of
    up to 9, up to 4 epochs."""
    return rng.randint(1, 400), rng.randint(1, 17), rng.randint(1, 9), rng.randint(1, 4)
