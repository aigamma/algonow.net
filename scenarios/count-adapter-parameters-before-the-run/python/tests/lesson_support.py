"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the size of an adapter found another way (by building its two
matrices and counting their cells), and seeded models of several widths,
depths, and vocabularies with three choices of which layers get adapters."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "adapter_count"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
MODELS = {"seed": 6301, "models": 600}
CHOICES = {"attention": ["q", "v"], "blocks": ["q", "v", "up", "down"], "everything": ["q", "v", "up", "down", "head"]}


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


def cells_of_adapter(rows, columns, rank):
    """The parameters of an adapter found another way: build its two
    matrices, one of rank rows by `columns`, and one of `rows` rows by
    rank, and count the cells."""
    down = [[0.0] * columns for _ in range(rank)]
    up = [[0.0] * rank for _ in range(rows)]
    return sum(len(row) for row in down) + sum(len(row) for row in up)


def model(hidden, blocks, vocabulary):
    """The layers of a model in the shape of the lesson's: an embedding,
    blocks with two square weights and two of four times the width, and a
    head as wide as the vocabulary."""
    layers = [("embedding", vocabulary, hidden)]
    for number in range(blocks):
        layers += [(f"block{number}.q", hidden, hidden), (f"block{number}.v", hidden, hidden),
                   (f"block{number}.up", 4 * hidden, hidden), (f"block{number}.down", hidden, 4 * hidden)]
    return layers + [("head", vocabulary, hidden)]


def random_models(seed=MODELS["seed"], models=MODELS["models"]):
    """Models of several widths, depths, and vocabularies, each with a rank
    and one of three choices of layers that get adapters. Returns
    (layers, targets, rank, hidden, choice)."""
    rng = random.Random(seed)
    out = []
    for _ in range(models):
        hidden = rng.choice([256, 512, 768, 1024])
        choice = rng.choice(sorted(CHOICES))
        out.append((model(hidden, rng.randint(2, 12), rng.choice([8_000, 32_000, 50_000])), CHOICES[choice], rng.choice([4, 8, 16, 32]), hidden, choice))
    return out


def random_layers(rng, most=8):
    """Up to `most` layers with small shapes and names of several kinds, a
    list of targets, and a rank."""
    kinds = ["q", "v", "up", "down", "head", "norm"]
    layers = [(f"part{number}.{rng.choice(kinds)}", rng.choice([1, 2, 3, 8, 20]), rng.choice([1, 2, 5, 8])) for number in range(rng.randint(0, most))]
    return layers, rng.sample(kinds, rng.randint(0, 4)), rng.choice([0, 1, 2, 4])
