"""Shared by the lesson's tests: where the files are, how to run one alone,
the lesson's numbers worked out another way, and thousands of seeded
comparisons of two prompts. The lesson files do not import this module, and
they run without it."""
import collections
import functools
import math
import pathlib
import random
import statistics
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "comparison_size"
FIXTURES = HERE.parent / "fixtures"

# The seeded comparisons. On every question one of three things happens: only
# the new prompt is right (a share of 0.115 of the questions), only the old one
# is right (0.085), or the two agree. So the new prompt is truly 3 points
# better, and the two disagree on 20 percent of the questions, as in the
# lesson. 2,000 comparisons are drawn for every number of questions. All of
# this is made up.
RUN = {"seed": 12101, "runs": 2000, "won": 0.115, "lost": 0.085}

# The question counts of the curve in the animation, and the differences of
# its practice curve, from 10 points down to 2.75.
SIZES = list(range(200, 3201, 100))
APART = [step / 10000 for step in range(1000, 274, -25)]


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


def tally_another_way(text):
    """The marks counted by a Counter."""
    counts = collections.Counter(text.split())
    return counts["01"], counts["10"], sum(counts.values())


def interval_another_way(won, lost, questions):
    """The difference and its range from the questions themselves: one number
    for each question, 1 where only the new prompt was right, -1 where only
    the old one was, and 0 where the two agree; then the mean of those numbers
    and 1.96 times its standard error."""
    each = [1] * won + [-1] * lost + [0] * (questions - won - lost)
    mean = statistics.fmean(each)
    error = statistics.pstdev(each) / math.sqrt(questions)
    return mean, mean - 1.96 * error, mean + 1.96 * error


def far_from_zero(spread, difference, questions):
    """How many standard errors lie between a difference and zero, when one
    question has the given spread (its variance) and there are so many."""
    return abs(difference) / math.sqrt(spread / questions)


def smallest(spread, difference, far):
    """The smallest number of questions that puts a difference so many
    standard errors from zero, found by trying: double until it is enough,
    then halve the gap."""
    high = 1
    while far_from_zero(spread, difference, high) < far:
        high *= 2
    low = high // 2
    while high - low > 1:
        middle = (low + high) // 2
        if far_from_zero(spread, difference, middle) < far:
            low = middle
        else:
            high = middle
    return high


def compare(rng, questions, p_won, p_lost):
    """One seeded comparison: on how many questions only the new prompt was
    right, and on how many only the old one."""
    won = lost = 0
    for _ in range(questions):
        roll = rng.random()
        if roll < p_won:
            won += 1
        elif roll < p_won + p_lost:
            lost += 1
    return won, lost


@functools.lru_cache(maxsize=None)
def comparisons(questions, p_won=RUN["won"], p_lost=RUN["lost"], seed=RUN["seed"], runs=RUN["runs"]):
    """So many seeded comparisons of one size."""
    rng = random.Random(seed)
    return tuple(compare(rng, questions, p_won, p_lost) for _ in range(runs))


@functools.lru_cache(maxsize=None)
def looked_at(questions, every, p_won, p_lost, seed=RUN["seed"] + 1, runs=RUN["runs"]):
    """Seeded comparisons that are looked at again and again: for every run,
    the counts after each `every` questions, up to `questions`, and at the end."""
    rng = random.Random(seed)
    out = []
    for _ in range(runs):
        won = lost = 0
        looks = []
        for number in range(1, questions + 1):
            roll = rng.random()
            if roll < p_won:
                won += 1
            elif roll < p_won + p_lost:
                lost += 1
            if number % every == 0 or number == questions:
                looks.append((won, lost, number))
        out.append(tuple(looks))
    return tuple(out)


@functools.lru_cache(maxsize=None)
def apart(each, share_old, share_new, seed=RUN["seed"] + 2, runs=RUN["runs"] // 2):
    """Seeded comparisons of two prompts on different questions: for every
    run, how many of its own questions each prompt got right."""
    rng = random.Random(seed)
    out = []
    for _ in range(runs):
        old = sum(1 for _ in range(each) if rng.random() < share_old)
        new = sum(1 for _ in range(each) if rng.random() < share_new)
        out.append((old, new))
    return tuple(out)
