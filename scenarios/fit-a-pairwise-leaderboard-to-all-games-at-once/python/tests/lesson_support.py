"""Shared by the lesson's tests: where the files are, how to run one alone,
the Elo chance made another way, the wins that a set of strengths expects,
and seeded leagues of models whose true strengths are known."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "pairwise_fit"
FIXTURES = HERE.parent / "fixtures"

# The seeded leagues: 40 of them, each with 6 models and 300 games. A model
# has a true strength, and the stronger of two wins a game with the chance
# that the strengths give. The sixth model joins late: it plays only in the
# last 30 percent of the games. All of these numbers are made up.
RUN = {"first_seed": 40000, "leagues": 40, "models": 6, "games": 300, "late_share": 0.3, "orders": 50}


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


def chance_another_way(mine, theirs):
    """The Elo chance written with e and the log of 10 in place of a power
    of 10."""
    return 1 / (1 + math.exp(math.log(10) * (theirs - mine) / 400))


def expected_wins(strengths, games):
    """The wins that each player would expect from its games at these
    strengths: for every game it played, its strength divided by the two
    strengths added up. Strengths that fit expect the wins that happened."""
    wins = {name: 0.0 for name in strengths}
    for winner, loser in games:
        both = strengths[winner] + strengths[loser]
        wins[winner] += strengths[winner] / both
        wins[loser] += strengths[loser] / both
    return wins


def shuffled(rng, games):
    """The games in a seeded order."""
    order = list(games)
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    return order


def league(seed, games=RUN["games"], favored=False):
    """True strengths and the games of one seeded league, and its random
    generator for more draws. With favored, the model that joins late plays
    four of five of its games against the two weakest models."""
    rng = random.Random(seed)
    count = RUN["models"]
    true = {f"m{number}": 10 ** ((count / 2 - number) * 0.15 + (rng.random() - 0.5) * 0.1) for number in range(count)}
    names = list(true)
    played = []
    for number in range(games):
        usable = names if number >= games * (1 - RUN["late_share"]) else names[:-1]
        first = usable[int(rng.random() * len(usable))]
        if favored and first == names[-1] and rng.random() < 0.8:
            second = names[-2 - int(rng.random() * 2)]
        else:
            second = first
            while second == first:
                second = usable[int(rng.random() * len(usable))]
        played.append((first, second) if rng.random() < true[first] / (true[first] + true[second]) else (second, first))
    return true, played, rng


def wrong_pairs(order, truth):
    """How many pairs of models stand in another order than their true
    strengths."""
    names = list(truth)
    wrong = 0
    for place, first in enumerate(names):
        for second in names[place + 1:]:
            wrong += (truth[first] > truth[second]) != (order.index(first) < order.index(second))
    return wrong
