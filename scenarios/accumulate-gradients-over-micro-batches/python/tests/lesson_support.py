"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an exact replay of a training run over fractions (no floating
point, and no accumulators: each update is computed from the examples of its
group directly), and seeded random examples and packings."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "gradient_accumulation"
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


def groups_by_count(batches, accumulate):
    """Which micro-batches share an update when one is made every
    `accumulate` micro-batches and on the last one."""
    indexes = list(range(len(batches)))
    return [indexes[start:start + accumulate] for start in range(0, len(indexes), accumulate)]


def groups_by_examples(batches, min_examples):
    """Which micro-batches share an update when one is made as soon as at
    least `min_examples` examples are waiting, and on the last micro-batch."""
    groups, current, waiting = [], [], 0
    for index, batch in enumerate(batches):
        current.append(index)
        waiting += len(batch)
        if waiting >= min_examples:
            groups.append(current)
            current, waiting = [], 0
    if current:
        groups.append(current)
    return groups


def exact_run(weight, batches, learning_rate, groups):
    """Replay the updates over fractions: for each group, the mean of
    (weight * x - y) * x over every example in its micro-batches."""
    weight = Fraction(str(weight))
    rate = Fraction(str(learning_rate))
    updates = []
    for group in groups:
        examples = [example for index in group for example in batches[index]]
        gradient = sum((weight * x - y) * x for x, y in examples) / len(examples)
        weight -= rate * gradient
        updates.append({"step": group[-1] + 1, "examples": len(examples), "gradient": gradient, "weight": weight})
    return weight, updates


def random_examples(rng, count):
    """Examples of y = 3x with integer noise, x from 1 to 3."""
    examples = []
    for _ in range(count):
        x = rng.randint(1, 3)
        examples.append((x, 3 * x + rng.randint(-1, 1)))
    return examples


def pack(examples, sizes):
    """Cut a list of examples into micro-batches of the given sizes, in order."""
    batches, start = [], 0
    for size in sizes:
        batches.append(examples[start:start + size])
        start += size
    assert start == len(examples)
    return batches


def random_sizes(rng, total):
    """Micro-batch sizes from 1 to 4 that add up to `total`."""
    sizes = []
    while total > 0:
        size = min(total, rng.randint(1, 4))
        sizes.append(size)
        total -= size
    return sizes
