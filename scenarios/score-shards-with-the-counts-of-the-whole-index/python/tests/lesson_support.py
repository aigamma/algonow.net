"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded index of 1,200 documents with the queries that are asked of
it. The lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "whole_counts"
FIXTURES = HERE.parent / "fixtures"

# The seeded index. A document belongs to one of four products. It has about six of the twenty words of its product,
# now and then a word of another product, four general words of which a few are very common, and two words of its own.
# A query is two words of one document: a word of its product, and one of its general words. All of it is made up: the
# numbers show what counts of one shard do to an index that is split by product, and not how any real index behaves.
PRODUCTS = ["billing", "api", "mobile", "admin"]
RUN = {"seed": 15001, "queries": 400}
SIZES = {"equal": [300, 300, 300, 300], "unequal": [600, 300, 200, 100]}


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


def pick(rng, count):
    """A place below count, from one number of the generator."""
    return int(rng.random() * count)


@functools.lru_cache(maxsize=None)
def documents(sizes="equal", seed=RUN["seed"]):
    """Every document of the seeded index as a tuple of its name, its product, and the frozen set of its words."""
    rng = random.Random(seed)
    out = []
    for product, size in zip(PRODUCTS, SIZES[sizes]):
        for number in range(size):
            words = set()
            for _ in range(6):
                words.add(f"{product}{pick(rng, 20)}")
            for other in PRODUCTS:
                if other != product and rng.random() < 0.25:
                    words.add(f"{other}{pick(rng, 20)}")
            for _ in range(4):
                words.add(f"g{int(60 * rng.random() ** 2)}")
            words.add(f"own-{product}-{number}")
            words.add(f"key{pick(rng, 400)}")
            out.append((f"{product}-{number}", product, frozenset(words)))
    return tuple(out)


@functools.lru_cache(maxsize=None)
def shards(sizes="equal", by="product", seed=RUN["seed"]):
    """The seeded index in four shards: by product, or with the same documents spread at random into shards of the
    same sizes. A dictionary of shards, each a dictionary from the name of a document to its words."""
    every = list(documents(sizes, seed))
    if by == "random":
        rng = random.Random(seed + 2)
        for place in range(len(every) - 1, 0, -1):
            other = pick(rng, place + 1)
            every[place], every[other] = every[other], every[place]
    out, start = {}, 0
    for product, size in zip(PRODUCTS, SIZES[sizes]):
        out[product if by == "product" else f"shard {len(out) + 1}"] = {name: words for name, _, words in every[start:start + size]}
        start += size
    return out


@functools.lru_cache(maxsize=None)
def queries(sizes="equal", seed=RUN["seed"]):
    """The queries: for a document drawn at random, one of the words of its product and one of its general words."""
    rng = random.Random(seed + 1)
    every = documents(sizes, seed)
    out = []
    for _ in range(RUN["queries"]):
        name, product, words = every[pick(rng, len(every))]
        mine = sorted(word for word in words if word.startswith(product))
        general = sorted(word for word in words if word.startswith("g"))
        out.append((mine[pick(rng, len(mine))], general[pick(rng, len(general))]))
    return tuple(out)
