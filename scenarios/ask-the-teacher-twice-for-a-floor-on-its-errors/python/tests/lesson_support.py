"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded teacher that is asked several times about every ticket. The
lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "ask_twice"
FIXTURES = HERE.parent / "fixtures"

# The seeded teacher. A ticket has one of four labels, and the teacher is of one of three minds about it. Sure: it
# gives the right label 98 times in 100. Torn: it wavers between the right label and the one that is most like it,
# and gives the right one with a chance between 0.5 and 0.9 that belongs to the ticket. A habit: it gives the label
# that is most like the right one 97 times in 100. All of it is made up: the numbers show what two askings can and
# cannot see of errors like these, and not how any real model errs.
LABELS = ["billing", "refund", "access", "bug"]
MIX = [0.40, 0.15, 0.25, 0.20]
LIKE = {"billing": "refund", "refund": "billing", "access": "bug", "bug": "access"}
RUN = {"seed": 14901, "tickets": 6000, "askings": 9}
# The shares of tickets about which the teacher is sure, torn, and of a habit.
MINDS = {"main": [0.80, 0.12, 0.08], "chance": [0.80, 0.20, 0.0], "habit": [0.87, 0.0, 0.13]}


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


def pick(rng, shares):
    """A place drawn with the given shares, from one number of the generator."""
    draw = rng.random()
    total = 0.0
    for place, share in enumerate(shares):
        total += share
        if draw < total:
            return place
    return len(shares) - 1


@functools.lru_cache(maxsize=None)
def teacher(world="main", seed=RUN["seed"]):
    """The right labels of the tickets, and the labels that each asking of the teacher gave: a tuple of right labels,
    and a tuple with one tuple of labels for every asking."""
    rng = random.Random(seed)
    tickets = []
    for _ in range(RUN["tickets"]):
        true = LABELS[pick(rng, MIX)]
        mind = pick(rng, MINDS[world])
        if mind == 0:
            chances = [0.98 if label == true else 0.02 / 3 for label in LABELS]
        elif mind == 1:
            right = 0.5 + 0.4 * rng.random()
            chances = [right if label == true else (1 - right if label == LIKE[true] else 0.0) for label in LABELS]
        else:
            chances = [0.03 if label == true else (0.97 if label == LIKE[true] else 0.0) for label in LABELS]
        tickets.append((true, chances))
    asked = random.Random(seed + 1)
    answers = [[LABELS[pick(asked, chances)] for _ in range(RUN["askings"])] for true, chances in tickets]
    return tuple(true for true, chances in tickets), tuple(tuple(row[asking] for row in answers) for asking in range(RUN["askings"]))
