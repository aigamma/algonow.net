"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded day of usage records in four files. The lesson files do not
import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "sorted_groups"
FIXTURES = HERE.parent / "fixtures"

# The seeded day: 2,000 customers, each with 1 to 30 requests of 50 to 3,999 tokens. A customer has a home region
# of four; 8 requests in 10 go to it, and the others to any region. Each region writes a file of its records that
# is sorted by customer. All of it is made up: the numbers show what a job that reads the files one after the other
# does to totals like these, and not what any real day of usage looks like.
RUN = {"seed": 14801, "customers": 2000, "regions": 4}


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
def files(seed=RUN["seed"]):
    """The four files of the seeded day: each a tuple of records, a customer and the tokens of one request, sorted
    by customer."""
    rng = random.Random(seed)
    out = [[] for _ in range(RUN["regions"])]
    for place in range(RUN["customers"]):
        name = f"c{place:04d}"
        home = int(rng.random() * RUN["regions"])
        for _ in range(1 + int(rng.random() * 30)):
            region = home if rng.random() < 0.8 else int(rng.random() * RUN["regions"])
            out[region].append((name, 50 + int(rng.random() * 3950)))
    return tuple(tuple(sorted(records, key=lambda record: record[0])) for records in out)


def chained(seed=RUN["seed"]):
    """The records of the four files, one file after the other: what the job read."""
    return [record for records in files(seed) for record in records]


def truth(seed=RUN["seed"]):
    """The tokens that every customer used, added up in a dictionary."""
    out = {}
    for customer, tokens in chained(seed):
        out[customer] = out.get(customer, 0) + tokens
    return out
