"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded releases of a model whose test set is cut into slices. The lesson
files do not import this module, and they run without it."""
import bisect
import fractions
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "stricter_bar"
FIXTURES = HERE.parent / "fixtures"

# The seeded releases. A test set has eight slices of 300 questions. For each question the old model and the new one
# are either both right, both wrong, or they differ: the new model loses the question with a chance of 6 in 100, and
# wins it with the same chance, when nothing has changed. In a slice with a real drop it loses with 12 in 100. In the
# case where the other slices gain, they win with 8 in 100. A release is one draw of all eight slices; every slice
# is drawn in two halves, so that a check on one half can be confirmed on the other. 10,000 releases a case.
#
# The model, the questions and the sizes are made up: the numbers show how often each way of reading eight checks
# flags a slice, in this made-up test set, and not what a real model does.
RUN = {"seed": 16901, "runs": 10000, "slices": 8, "questions": 300, "base": 0.06, "drop": 0.12, "gain": 0.02}
CASES = {
    "no change": ((), 0.0),
    "one drop": ((3,), 0.0),
    "three drops": ((1, 4, 6), 0.0),
    "one drop, the others gain": ((3,), RUN["gain"]),
}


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


def exact(lost, won):
    """The second calculation of a chance, in whole numbers: the ways to have fewer losses are taken from all ways."""
    changed = lost + won
    fewer = sum(math.comb(changed, losses) for losses in range(lost))
    return fractions.Fraction(2 ** changed - fewer, 2 ** changed)


@functools.lru_cache(maxsize=None)
def summed(size, share):
    """For a number of questions and the chance of a hit on each: the chance of at most 0, 1, 2 and so on hits."""
    total, sums = 0.0, []
    for hits in range(size + 1):
        total += math.comb(size, hits) * share ** hits * (1 - share) ** (size - hits)
        sums.append(total)
    return sums


def hits(rng, size, share):
    """A number of hits among so many questions, drawn with one random number from the summed chances."""
    return min(size, bisect.bisect_left(summed(size, share), rng.random()))


def drawn(rng, size, lose, win):
    """How many questions of a slice the new model loses and how many it wins: first the losses among all questions,
    then the wins among the rest."""
    lost = hits(rng, size, lose)
    return lost, hits(rng, size - lost, win / (1 - lose))


@functools.lru_cache(maxsize=None)
def releases(case, questions=RUN["questions"]):
    """The releases of one case: for each, the two halves of every slice as (lost, won)."""
    drops, gain = CASES[case]
    rng = random.Random(RUN["seed"] + 1000 * list(CASES).index(case) + questions)
    made = []
    for _ in range(RUN["runs"]):
        halves = []
        for size in (questions // 2, questions - questions // 2):
            half = {}
            for number in range(RUN["slices"]):
                half[f"s{number}"] = drawn(rng, size, RUN["drop"] if number in drops else RUN["base"], RUN["base"] + (0.0 if number in drops else gain))
            halves.append(half)
        made.append(tuple(halves))
    return made


def whole(release):
    """The counts of a release with its two halves put together."""
    first, second = release
    return {name: (first[name][0] + second[name][0], first[name][1] + second[name][1]) for name in first}


@functools.lru_cache(maxsize=None)
def tails(changed):
    """For a number of changed questions: in how many of all ways there are at least 0, 1, 2 and so on losses."""
    sums, total = [0] * (changed + 2), 0
    for losses in range(changed, -1, -1):
        total += math.comb(changed, losses)
        sums[losses] = total
    return sums


def of_all(counts):
    """The chance of the whole test set: the losses and the wins of every slice put together. The same number as
    chance gives, from a table for each number of changed questions, since the whole set has many."""
    lost, won = sum(pair[0] for pair in counts.values()), sum(pair[1] for pair in counts.values())
    return tails(lost + won)[lost] / 2 ** (lost + won)


def by_share(values, alpha=0.05):
    """A rival that bounds another thing, the share of the flags that are false: the k smallest chances are flagged
    for the largest k whose chance is at most alpha times k over the number of slices."""
    names = sorted(values, key=values.get)
    last = 0
    for place, name in enumerate(names, 1):
        if values[name] <= alpha * place / len(names):
            last = place
    return names[:last]


@functools.lru_cache(maxsize=None)
def measured(case, questions=RUN["questions"]):
    """For one case, each way of reading the eight checks as [releases with a flag, real drops found, releases in
    which a slice without a drop is flagged]: every slice alone, all together, in turn, by the share of false flags,
    confirmed on the second half, and one check of the whole test set, which names no slice."""
    from stricter_bar import practice_answer, solution
    chance = functools.lru_cache(maxsize=None)(solution.chance)
    real = {f"s{number}" for number in CASES[case][0]}
    ways = {"alone": solution.each_alone, "together": solution.all_together, "in turn": practice_answer.in_turn, "by share": by_share}
    found = {name: [0, 0, 0] for name in list(ways) + ["halves", "whole set"]}
    for release in releases(case, questions):
        counts = whole(release)
        values = {name: chance(*pair) for name, pair in counts.items()}
        flags = {name: set(way(values)) for name, way in ways.items()}
        flags["halves"] = {name for name in counts if chance(*release[0][name]) <= solution.ALPHA and chance(*release[1][name]) <= solution.ALPHA}
        for name, got in flags.items():
            found[name][0] += bool(got)
            found[name][1] += len(got & real)
            found[name][2] += bool(got - real)
        found["whole set"][0] += of_all(counts) <= solution.ALPHA
    return found
