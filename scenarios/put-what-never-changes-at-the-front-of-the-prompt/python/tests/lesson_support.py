"""Shared by the lesson's tests: where the files are, how to run one alone,
a bill made another way, seeded traffic, and three other ways to build a
prompt."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "stable_front"
FIXTURES = HERE.parent / "fixtures"

# The seeded traffic: 2,000 requests. The gaps between two requests follow
# one random rule with a mean of one minute, so some are seconds and some
# are longer than the life of the cache. The time of day in a prompt is
# given to the second. A customer is one of 40, a few of them far more often
# than the rest, and a question has 80 to 299 tokens. All of this is made up.
RUN = {"seed": 11601, "requests": 2000, "mean_gap": 1.0, "customers": 40}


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


def bill_another_way(requests, build, lifetime, write, read):
    """The bill made without a cache that is kept up to date: for each
    request the latest earlier request with the same front is looked for, and
    the front is a hit when that one came less than `lifetime` minutes
    before. Returns the kinds and the hundredths, request by request."""
    built = [build(*request) for request in requests]
    kinds, billed = [], []
    for place, (blocks, front) in enumerate(built):
        before = [requests[other][0] for other in range(place) if built[other][0][:built[other][1]] == blocks[:front]]
        hit = bool(before) and requests[place][0] - before[-1] < lifetime
        kinds.append("hit" if hit else "write")
        billed.append(sum(tokens for text, tokens in blocks[:front]) * (read if hit else write) + sum(tokens for text, tokens in blocks[front:]) * 100)
    return kinds, billed


def traffic(seed=RUN["seed"], count=RUN["requests"], mean_gap=RUN["mean_gap"]):
    """Seeded requests in the form of the lesson: the minute, the time of
    day to the second, the customer, and the tokens of the question."""
    rng = random.Random(seed)
    now = 0.0
    requests = []
    for _ in range(count):
        now += -mean_gap * math.log(1.0 - rng.random())
        seconds = int(now * 60)
        clock = f"{9 + seconds // 3600:02d}:{seconds // 60 % 60:02d}:{seconds % 60:02d}"
        requests.append((round(now, 4), clock, f"customer {int(RUN['customers'] * rng.random() ** 2)}", 80 + int(rng.random() * 220)))
    return requests


def customer_in_front(stable):
    """A way to build a prompt with the customer before the mark: a front for
    each customer."""
    def build(minute, clock, customer, question):
        blocks = list(stable) + [(f"the customer is {customer}", 10), (f"the time is {clock}", 8), (f"question {minute}", question)]
        return blocks, len(stable) + 1
    return build


def order_by_process(stable, processes):
    """A way to build a prompt in which each of several server processes
    puts the stable parts in an order of its own, as happens when they are
    read from a set. A request goes to a process by its minute."""
    def build(minute, clock, customer, question):
        turn = int(minute * 1000) % processes % len(stable)
        blocks = list(stable[turn:]) + list(stable[:turn]) + [(f"the time is {clock}", 8), (f"the customer is {customer}", 10), (f"question {minute}", question)]
        return blocks, len(stable)
    return build
