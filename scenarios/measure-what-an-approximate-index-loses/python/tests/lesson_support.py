"""Shared by the lesson's tests: where the files are, how to run one alone,
searches made another way, and a seeded index of 1,500 vectors. The lesson
files do not import this module, and they run without it."""
import functools
import heapq
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "approximate_index"
FIXTURES = HERE.parent / "fixtures"

# The seeded index: 1,500 vectors of 8 numbers that lie in 8 wide clumps, as
# the vectors of texts about 8 subjects would. 40 centers are found from the
# vectors themselves, by moving each center five times to the middle of the
# vectors nearest to it, and every vector goes into the cell of its nearest
# center. 200 queries come from the same clumps. A search returns the 10
# nearest vectors. All of this is made up.
RUN = {"seed": 12001, "vectors": 1500, "width": 8, "clumps": 8, "spread": 0.8, "cells": 40, "rounds": 5, "queries": 200, "k": 10}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def squared(one, other):
    return sum((left - right) ** 2 for left, right in zip(one, other))


def exact_another_way(query, chunks, k):
    """The names of the k nearest chunks, by a heap of squared distances."""
    return [name for far, place, name in heapq.nsmallest(k, ((squared(query, vector), place, name) for place, (name, vector) in enumerate(chunks)))]


def cells_another_way(chunks, centers):
    """The cells, by the smallest squared distance to a center."""
    cells = [[] for _ in centers]
    for name, vector in chunks:
        cells[min(range(len(centers)), key=lambda place: (squared(vector, centers[place]), place))].append((name, vector))
    return cells


def approximate_another_way(query, centers, cells, probes, k):
    """The k nearest chunks of the cells of the nearest centers, and how many chunks those cells hold."""
    nearest = sorted(range(len(centers)), key=lambda place: (squared(query, centers[place]), place))[:probes]
    candidates = [chunk for place in nearest for chunk in cells[place]]
    return exact_another_way(query, candidates, k), len(candidates)


def clump_middles(rng, count, width):
    return [[2 * rng.random() - 1 for _ in range(width)] for _ in range(count)]


def draw(rng, middles, count, spread):
    """Seeded vectors: the middle of one clump, and a little to every side."""
    vectors = []
    for _ in range(count):
        middle = middles[int(rng.random() * len(middles))]
        vectors.append(tuple(value + spread * (rng.random() + rng.random() + rng.random() + rng.random() - 2) for value in middle))
    return vectors


def train_centers(rng, vectors, count, rounds):
    """Centers found from the vectors: begin at vectors picked by chance, and move each center a few times to
    the middle of the vectors that are nearest to it."""
    centers = [vectors[int(rng.random() * len(vectors))] for _ in range(count)]
    for _ in range(rounds):
        groups = [[] for _ in centers]
        for vector in vectors:
            groups[min(range(len(centers)), key=lambda place: math.dist(vector, centers[place]))].append(vector)
        centers = [tuple(sum(column) / len(group) for column in zip(*group)) if group else center for group, center in zip(groups, centers)]
    return centers


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"]):
    """The chunks with their vectors, the centers of the index, the queries, and the middles of the clumps."""
    rng = random.Random(seed)
    middles = clump_middles(rng, RUN["clumps"], RUN["width"])
    vectors = draw(rng, middles, RUN["vectors"], RUN["spread"])
    centers = train_centers(rng, vectors, RUN["cells"], RUN["rounds"])
    queries = draw(rng, middles, RUN["queries"], RUN["spread"])
    chunks = [(f"c{number + 1}", vector) for number, vector in enumerate(vectors)]
    return chunks, centers, [(f"q{number + 1}", vector) for number, vector in enumerate(queries)], middles
