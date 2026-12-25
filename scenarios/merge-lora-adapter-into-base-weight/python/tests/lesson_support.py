"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the same matrix arithmetic over exact fractions (written with
comprehensions and zip over transposed columns, where the lesson uses index
loops), and seeded random matrices with entries in quarters."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "lora_merge"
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


def exact(matrix):
    return [[Fraction(str(value)) for value in row] for row in matrix]


def exact_product(left, right):
    """Rows of the left times columns of the right, over fractions."""
    columns = list(zip(*exact(right)))
    return [[sum(a * b for a, b in zip(row, column)) for column in columns] for row in exact(left)]


def exact_merge(weight, lora_b, lora_a, alpha):
    scale = Fraction(str(alpha)) / len(lora_a)
    return [[w + scale * d for w, d in zip(weight_row, delta_row)] for weight_row, delta_row in zip(exact(weight), exact_product(lora_b, lora_a))]


def exact_apply(matrix, vector):
    values = [Fraction(str(value)) for value in vector]
    rows = matrix if isinstance(matrix[0][0], Fraction) else exact(matrix)
    return [sum(a * b for a, b in zip(row, values)) for row in rows]


def as_floats(matrix):
    return [[float(value) for value in row] for row in matrix]


def random_matrix(rng, rows, columns):
    """Entries in quarters from -2 to 2: exact as floats and as fractions."""
    return [[rng.randint(-8, 8) / 4 for _ in range(columns)] for _ in range(rows)]


def random_case(rng):
    """A weight, an adapter of rank 1 to 4, an alpha, and an input vector."""
    outputs, inputs, rank = rng.randint(1, 5), rng.randint(1, 5), rng.randint(1, 4)
    return {"weight": random_matrix(rng, outputs, inputs), "b": random_matrix(rng, outputs, rank), "a": random_matrix(rng, rank, inputs),
            "alpha": rng.choice([1.0, 2.0, 4.0, 8.0, 16.0]), "x": [rng.randint(-8, 8) / 4 for _ in range(inputs)]}
