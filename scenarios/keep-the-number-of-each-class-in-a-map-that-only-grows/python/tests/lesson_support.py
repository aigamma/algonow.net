"""Shared by the lesson's tests: where the files are, how to run one alone,
and two hundred seeded histories of ten weeks of tickets. The lesson files
do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

from class_numbers import solution

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "class_numbers"
FIXTURES = HERE.parent / "fixtures"

# The seeded histories. Each is ten weeks of two hundred tickets. Four of fourteen classes are there from the first
# week, and in each later week a new class appears with a chance of 0.45. Which classes come, and when, is drawn
# anew for every history, and so is how common each class is. All of it is made up: the numbers show what happens
# to stored examples when the numbers of the classes are made anew every week, and not what any real set of tickets
# looks like.
RUN = {"seed": 15401, "histories": 200, "weeks": 10, "start": 4, "tickets": 200, "new": 0.45}
NAMES = ["account", "billing", "bug", "cancel", "delivery", "export", "invoice", "login", "outage", "pricing", "refund", "shipping", "upgrade", "warranty"]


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


def history(rng):
    """The true class of every ticket of ten weeks, week by week."""
    order = list(NAMES)
    rng.shuffle(order)
    known, waiting = order[:RUN["start"]], order[RUN["start"]:]
    weeks = []
    for week in range(RUN["weeks"]):
        if week > 0 and waiting and rng.random() < RUN["new"]:
            known.append(waiting.pop(0))
        weights = [1 + 3 * rng.random() for _ in known]
        weeks.append(rng.choices(known, weights, k=RUN["tickets"]))
    return weeks


@functools.lru_cache(maxsize=None)
def histories(seed=RUN["seed"]):
    rng = random.Random(seed)
    return tuple(tuple(tuple(week) for week in history(rng)) for _ in range(RUN["histories"]))


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"]):
    """Every history stored twice with the lesson's own functions: as shipped, every week with the numbers of its
    own classes, and with the rule, with one map that is kept. Read back at the end: as shipped with the classes
    of the last week."""
    out = {"examples": 0, "shipped": 0, "rule": 0, "histories with any": 0, "shares": [], "classes": [], "quiet": 0, "read as shipped": 0, "read with the map": 0, "predictions": 0}
    rng = random.Random(seed + 1000)
    for weeks in histories(seed):
        truth = [label for week in weeks for label in week]
        stored, classes = [], []
        quiet = False
        seen = set()
        for week in weeks:
            numbers, classes = solution.numbers_as_shipped(list(week))
            stored += numbers
            quiet = quiet or bool(seen - set(week))
            seen |= set(week)
        wrong = sum(1 for number, label in zip(stored, truth) if number >= len(classes) or classes[number] != label)
        number_of = {}
        kept = []
        for week in weeks:
            kept += solution.numbers_with(number_of, list(week))
        right = solution.misread(kept, solution.names_of(number_of), truth)
        out["examples"] += len(truth)
        out["shipped"] += wrong
        out["rule"] += right
        out["histories with any"] += wrong > 0
        out["shares"].append(wrong / len(truth))
        out["classes"].append(len(number_of))
        out["quiet"] += quiet
        # A model that was trained in the first week names the right class for nine tickets in ten of that week,
        # as a number of that week. Its numbers are then read with the classes of the last week, and with the map.
        first = sorted(set(weeks[0]))
        for label in weeks[0]:
            said = label if rng.random() < 0.9 else rng.choice(first)
            number = first.index(said)
            out["predictions"] += 1
            out["read as shipped"] += number < len(classes) and classes[number] == label
            out["read with the map"] += said == label
    out["shares"] = sorted(out["shares"])
    return out


@functools.lru_cache(maxsize=None)
def retirements(module_name, seed=15403):
    """Two hundred histories of a map with a practice file: classes are added, one of them is retired, and more
    are added. In how many histories two classes end with one number, and in how many a number that a retired
    class had is given again."""
    module = __import__(f"class_numbers.{module_name}", fromlist=["retire"])
    rng = random.Random(seed)
    shared = reused = lost = 0
    for _ in range(RUN["histories"]):
        order = list(NAMES)
        rng.shuffle(order)
        number_of, retired = {}, set()
        module.numbers_with(number_of, retired, order[:rng.randrange(3, 8)])
        given = dict(number_of)
        gone = rng.choice(sorted(number_of))
        module.retire(number_of, retired, gone)
        module.numbers_with(number_of, retired, [name for name in order[8:8 + rng.randrange(1, 5)]])
        numbers = list(number_of.values())
        shared += len(set(numbers)) < len(numbers)
        reused += any(number == given[gone] for label, number in number_of.items() if label != gone)
        lost += gone not in number_of
    return {"shared": shared, "reused": reused, "lost": lost}
