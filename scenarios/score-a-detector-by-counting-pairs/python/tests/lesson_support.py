"""Shared by the lesson's tests: where the files are, how to run one alone,
seeded tickets with the scores of two seeded detectors, seeded tickets in
three queues, and the counts of the lesson made another way. The lesson
files do not import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "count_pairs"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 2,000 tickets, of which about 35 in 100 are urgent, and
# two detectors. Both see the same signal, which is higher for an urgent
# ticket, through noise. Detector A has more noise, and its scores are
# spread around one half. Detector B has less noise, and every one of its
# scores is multiplied by 0.55, so that few of them reach one half. All of
# this is made up: it shows what a count at one threshold and a count of
# pairs each see, and not how any real detector scores.
RUN = {"seed": 13301, "tickets": 2000, "urgent": 0.35}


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


def squash(value):
    return 1 / (1 + math.exp(-value))


@functools.lru_cache(maxsize=None)
def tickets(seed=RUN["seed"], count=RUN["tickets"], share=RUN["urgent"]):
    """The seeded tickets in the form of the lesson: a name, urgent or not, the score of A, and the score of B."""
    rng = random.Random(seed)
    out = []
    for place in range(count):
        urgent = rng.random() < share
        signal = 1.6 if urgent else 0.0
        a = squash(signal - 0.8 + (rng.random() + rng.random() + rng.random() - 1.5) * 2.4)
        b = 0.55 * squash(signal - 0.8 + (rng.random() + rng.random() + rng.random() - 1.5) * 1.3)
        out.append((f"k{place + 1:04d}", urgent, round(a, 4), round(b, 4)))
    return tuple(out)


@functools.lru_cache(maxsize=None)
def queued(seed=RUN["seed"] + 10, count=1500):
    """Seeded tickets in three queues, in the form of the practice file: a name, a queue, urgent or not, and a
    score. The queues differ in how many of their tickets are urgent and in how high their scores are as a group;
    inside a queue an urgent ticket is only a little higher."""
    rng = random.Random(seed)
    out = []
    for place in range(count):
        queue = int(rng.random() * 3)
        urgent = rng.random() < (0.05, 0.15, 0.40)[queue]
        score = squash((-1.2, 0.0, 1.4)[queue] + (0.5 if urgent else 0.0) + (rng.random() + rng.random() + rng.random() - 1.5) * 1.6)
        out.append((f"q{place + 1:04d}", ("returns", "support", "billing")[queue], urgent, round(score, 4)))
    return tuple(out)


def auc_by_ranks(pairs):
    """The share of pairs in the right order from one sorted list: the sum of the ranks of the urgent tickets, with
    the mean rank for tickets of one score, less what the urgent tickets take up among themselves."""
    ranked = sorted(pairs, key=lambda pair: pair[1])
    ranks, place = {}, 0
    while place < len(ranked):
        end = place
        while end < len(ranked) and ranked[end][1] == ranked[place][1]:
            end += 1
        ranks[ranked[place][1]] = (place + 1 + end) / 2
        place = end
    high = [score for urgent, score in pairs if urgent]
    low = len(pairs) - len(high)
    return (sum(ranks[score] for score in high) - len(high) * (len(high) + 1) / 2) / (len(high) * low)


def right_another_way(pairs, threshold):
    """Tickets that a threshold gets right, from four counts."""
    caught = sum(1 for urgent, score in pairs if urgent and score >= threshold)
    passed = sum(1 for urgent, score in pairs if not urgent and score < threshold)
    return caught + passed


def best_another_way(pairs):
    """The best threshold with max and a key: the most tickets right, and of equals the lower threshold."""
    return max(((threshold, right_another_way(pairs, threshold)) for threshold in sorted({score for urgent, score in pairs})), key=lambda item: (item[1], -item[0]))


def within_another_way(rows):
    """The practice answer another way: the tickets are put into one list for each queue first, and the pairs of
    each list are counted."""
    lists = {}
    for name, queue, urgent, score in rows:
        lists.setdefault(queue, []).append((urgent, score))
    wins = count = 0
    for pairs in lists.values():
        high, low = [score for urgent, score in pairs if urgent], [score for urgent, score in pairs if not urgent]
        wins += sum(1.0 if one > other else (0.5 if one == other else 0.0) for one in high for other in low)
        count += len(high) * len(low)
    return float(wins), count
