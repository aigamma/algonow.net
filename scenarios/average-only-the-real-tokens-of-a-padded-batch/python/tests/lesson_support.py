"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded index of 300 help pages that are embedded in padded batches
while their queries are embedded alone. The lesson files do not import this
module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "masked_mean"
FIXTURES = HERE.parent / "fixtures"

# The seeded index. Each of 300 pages has a topic, a vector of 12 numbers, and between 3 and 45 tokens; the vector
# that the model writes for a token is the topic of its page with noise added. A query about a page has 3 to 6
# tokens of the same kind. At a pad the model writes one vector that is the same everywhere, and it is no vector
# of zeros. The pages are embedded in batches of 16 in the order they came, each batch filled up with pads to its
# longest page; a query is embedded alone. A way of making the vectors is measured by how many of the 300 queries
# find their own page as the closest one.
#
# The index is made up: the numbers show what each way does on these pages, and not what an embedding model of a
# real product writes at a pad.
RUN = {"seed": 17401, "pages": 300, "numbers": 12, "noise": 1.2, "lengths": (3, 4, 5, 6, 8, 10, 14, 20, 30, 45), "query": (3, 6), "batch": 16}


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


@functools.lru_cache(maxsize=None)
def pages(seed=RUN["seed"]):
    """What the model writes at a pad, and the pages: for each its id, the vectors of its tokens, and the vectors
    of the tokens of a query about it."""
    rng = random.Random(seed)
    pad = tuple(rng.gauss(0, 1) for place in range(RUN["numbers"]))
    made = []
    for number in range(RUN["pages"]):
        topic = [rng.gauss(0, 1) for place in range(RUN["numbers"])]
        length = rng.choice(RUN["lengths"])
        tokens = tuple(tuple(value + rng.gauss(0, RUN["noise"]) for value in topic) for token in range(length))
        query = tuple(tuple(value + rng.gauss(0, RUN["noise"]) for value in topic) for token in range(rng.randint(*RUN["query"])))
        made.append((number, tokens, query))
    return pad, tuple(made)


def batches(seed=RUN["seed"], size=RUN["batch"], by_length=False, pad=None):
    """The pages as the model gives them back: batches of rows, each row a page id, its token vectors filled up
    with the vector of a pad to the longest page of its batch, and its mask. The pages come in the order they were
    made, or shortest first; the vector of a pad can be another one, for a model that writes zeros there."""
    given, made = pages(seed)
    filler = list(given if pad is None else pad)
    rows = sorted(made, key=lambda page: len(page[1])) if by_length else list(made)
    out = []
    for start in range(0, len(rows), size):
        part = rows[start:start + size]
        longest = max(len(tokens) for number, tokens, query in part)
        out.append([(number, [list(token) for token in tokens] + [filler] * (longest - len(tokens)), [1] * len(tokens) + [0] * (longest - len(tokens))) for number, tokens, query in part])
    return out


def slots(table):
    """How many places some batches have, and how many of them hold a pad."""
    places = sum(len(mask) for batch in table for number, row, mask in batch)
    return places, places - sum(sum(mask) for batch in table for number, row, mask in batch)


def index(table, masked):
    """The vector that is kept for each page: the mean of its whole row, as shipped, or the mean of its real
    tokens, by the rule."""
    from masked_mean import solution
    kept = {}
    for batch in table:
        for number, row, mask in batch:
            kept[number] = solution.mean_of_real(row, mask) if masked else solution.mean_of_row(row)
    return kept


def dot(one, other):
    return math.fsum(this * that for this, that in zip(one, other, strict=True))


def unit(vector):
    """A second way to the vector of the practice answer."""
    length = math.hypot(*vector)
    return [value / length for value in vector]


def found(kept, seed=RUN["seed"], by="cosine"):
    """How many queries find their own page as the closest one, and that count for each length of page. Closest
    is by the cosine of the lesson, or by the plain dot product."""
    from masked_mean import solution
    given, made = pages(seed)
    hits, by_length = 0, {}
    for number, tokens, query in made:
        vector = solution.mean_of_row([list(token) for token in query])
        best = solution.closest(vector, kept)[0] if by == "cosine" else max(kept, key=lambda other: dot(vector, kept[other]))
        count = by_length.setdefault(len(tokens), [0, 0])
        count[0] += best == number
        count[1] += 1
        hits += best == number
    return hits, [[length, *by_length[length]] for length in sorted(by_length)]


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"]):
    """Every way of making the vectors of the index, as [queries that find their page, places in the batches,
    places that hold a pad, calls of the model]: the mean of the whole row as shipped; the mean of the real tokens;
    as shipped with the pages sorted by length before they are batched; as shipped with one page to a batch; as
    shipped with batches of 64; and as shipped for a model that writes zeros at a pad."""
    zeros = [0.0] * RUN["numbers"]
    ways = {"shipped": (batches(seed), False), "the rule": (batches(seed), True), "sorted": (batches(seed, by_length=True), False), "alone": (batches(seed, size=1), False), "larger": (batches(seed, size=64), False),
            "zeros": (batches(seed, pad=zeros), False)}
    return {name: [found(index(table, masked), seed)[0], *slots(table), len(table)] for name, (table, masked) in ways.items()}
