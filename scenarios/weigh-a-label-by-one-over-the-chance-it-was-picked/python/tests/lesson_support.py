"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded traffic of 20,000 prompts whose labels are bought again and again
with the chances of the lesson. The lesson files do not import this module,
and they run without it."""
import functools
import math
import pathlib
import random
import statistics
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "pick_weights"
FIXTURES = HERE.parent / "fixtures"

# The seeded traffic. Each of 20,000 prompts has a margin of the student between 0 and 1, more often a large one
# than a small one, and the student agrees with the teacher more often when its margin is large: on 35 of 100
# prompts with a margin near 0, and on 98 of 100 with a margin near 1. The labels are then bought 400 times, each
# time with other draws, to see how far the share of a labeled set lies from the share of all the traffic. The
# seeds of the 400 draws are themselves drawn from one generator, so that no two of them are neighbors.
#
# The traffic is made up: the numbers show what each way of counting does on this traffic, and not how a student
# of a real product agrees with its teacher.
RUN = {"seed": 17301, "prompts": 20000, "power": 0.7, "agrees": (0.35, 0.63), "draws": 400}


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
def traffic(seed=RUN["seed"]):
    """The prompts of the seeded traffic: for each its id, the margin of the student, and whether the student
    agrees with the teacher."""
    rng = random.Random(seed)
    base, slope = RUN["agrees"]
    made = []
    for number in range(RUN["prompts"]):
        margin = rng.random() ** RUN["power"]
        made.append((number, margin, rng.random() < base + slope * margin))
    return tuple(made)


@functools.lru_cache(maxsize=None)
def seeds(seed, purpose):
    """The seeds of the draws of some traffic, for one purpose: picking the labels, or picking an even sample."""
    master = random.Random(f"{seed} {purpose}")
    return tuple(master.getrandbits(48) for draw in range(RUN["draws"]))


@functools.lru_cache(maxsize=None)
def table(count=1000):
    """The twenty prompts of the lesson, picked again and again with other draws: the mean of the plain share and
    of the weighted one, the least and the largest of each, in how many draws the weighted share is the closer one
    to the share of all twenty, the mean of the agreeing weight and of the whole weight, the fewest and the most
    labels, and how often each prompt was picked."""
    from pick_weights import solution
    truth, size = solution.plain(solution.PROMPTS)
    master = random.Random("the table of the lesson")
    plain, weighted, heavy, whole, sizes, closer, often = [], [], [], [], [], 0, {number: 0 for number, margin, agrees in solution.PROMPTS}
    for draw in range(count):
        labeled = solution.picked(solution.PROMPTS, random.Random(master.getrandbits(48)))
        agreed, labels = solution.plain(labeled)
        part, total = solution.weighted(labeled)
        plain.append(agreed / labels)
        weighted.append(part / total)
        heavy.append(part)
        whole.append(total)
        sizes.append(labels)
        closer += abs(part / total - truth / size) < abs(agreed / labels - truth / size)
        for row in labeled:
            often[row[0]] += 1
    return {"plain": [round(statistics.fmean(plain), 4), round(min(plain), 4), round(max(plain), 4)], "weighted": [round(statistics.fmean(weighted), 4), round(min(weighted), 4), round(max(weighted), 4)], "closer": closer,
            "weight": [round(statistics.fmean(heavy), 3), round(statistics.fmean(whole), 3)], "labels": [min(sizes), max(sizes)], "often": list(often.values()),
            "percent": [f"{100 * value:.1f}" for value in (statistics.fmean(plain), statistics.fmean(weighted), min(weighted), max(weighted))]}


def steep(margin):
    """Other chances, for a rival: the sure prompts are picked with a chance of 1 in 20 and not 1 in 4."""
    from pick_weights import solution
    return 0.05 if margin >= 0.5 else solution.chance_of(margin)


def labels(draw, seed=RUN["seed"], chance=None):
    """The labels of one draw: the prompts that the lesson's picked sends to the teacher, each with its chance.
    With other chances the same draws are used, so that only the chances differ."""
    from pick_weights import solution
    rng = random.Random(seeds(seed, "labels")[draw])
    if chance is None:
        return solution.picked(traffic(seed), rng)
    return [(number, margin, chance(margin), agrees) for number, margin, agrees in traffic(seed) if rng.random() < chance(margin)]


def effective(labeled):
    """A second way to the count of the practice answer: with the exact sum of the standard library."""
    weights = [1 / chance for number, margin, chance, agrees in labeled]
    return math.fsum(weights) ** 2 / math.fsum(weight * weight for weight in weights) if weights else 0.0


def even_spread(share, size, whole):
    """The spread that the share of an even sample has, by the formula for a sample drawn without putting back."""
    return math.sqrt(share * (1 - share) / size * (whole - size) / (whole - 1))


def as_tight_as(spread, share, whole):
    """The size of the even sample that would have a given spread: the same formula, turned around."""
    return share * (1 - share) * whole / (spread ** 2 * (whole - 1) + share * (1 - share))


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], chance=None):
    """Every way of counting, on the labels of each draw: for each way the mean of its share over the draws, the
    spread of the share (its standard deviation), and how far the worst draw lies from the share of all the traffic;
    and the mean of each in percent with one place, as the page tells it, taken from the mean before it is rounded.
    The ways: every label counts for one, as shipped; the rule, the agreeing weight over the sum of the weights;
    the agreeing weight over the number of all the prompts; and, as rivals that pick in another way, an even sample
    of as many labels, and the prompts with the smallest margins, as many as there are labels."""
    from pick_weights import solution
    prompts = traffic(seed)
    truth = sum(agrees for number, margin, agrees in prompts) / len(prompts)
    by_margin = sorted(prompts, key=lambda prompt: prompt[1])
    shares = {"plain": [], "the rule": [], "by the size": [], "even": [], "smallest": []}
    sizes, worth, closer = [], [], 0
    for draw in range(RUN["draws"]):
        labeled = labels(draw, seed, chance)
        agreed, size = solution.plain(labeled)
        heavy, total = solution.weighted(labeled)
        shares["plain"].append(agreed / size)
        shares["the rule"].append(heavy / total)
        shares["by the size"].append(heavy / len(prompts))
        even = random.Random(seeds(seed, "even")[draw]).sample(prompts, size)
        shares["even"].append(solution.plain(even)[0] / size)
        shares["smallest"].append(solution.plain(by_margin[:size])[0] / size)
        sizes.append(size)
        worth.append(effective(labeled))
        closer += abs(heavy / total - truth) < abs(agreed / size - truth)
    found = {name: [round(statistics.fmean(values), 4), round(statistics.pstdev(values), 4), round(max(abs(value - truth) for value in values), 4)] for name, values in shares.items()}
    return {"truth": round(truth, 4), "labels": round(statistics.fmean(sizes)), "worth": round(statistics.fmean(worth)), "as tight as": round(as_tight_as(statistics.pstdev(shares["the rule"]), truth, len(prompts))), "closer": closer,
            "low": sum(value < truth for value in shares["plain"]), "shares": found, "percent": {name: f"{100 * statistics.fmean(values):.1f}" for name, values in shares.items()} | {"truth": f"{100 * truth:.1f}"}}
