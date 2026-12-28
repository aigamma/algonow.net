"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded teacher with a small student that is trained on its soft labels.
The lesson files do not import this module, and they run without it."""
import functools
import math
import os
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "class_names"
FIXTURES = HERE.parent / "fixtures"

# The seeded tickets. A ticket is a point of three numbers around the center of its class, and the teacher says for a
# point how sure it is of every class that it knows: the nearer a center, the larger the share. The class returns lies
# near the class shipping, as tickets about a parcel that goes back lie near tickets about a parcel that does not come.
# A run has 600 rows that were written before the class returns was added, with four shares in the sorted order of
# that time, and 400 rows written after it, with five shares in the sorted order of today. The student keeps one
# center for each class, the mean of the points with the share of the class as the weight, and how common each class
# is; it is asked about 2,000 other tickets of today. Ten runs, each with its own seed.
#
# The tickets, the teacher and the student are made up; the numbers show what reading a share under another name does
# to a student, and not how good any real student is.
RUN = {"seed": 16701, "runs": 10, "old": 600, "new": 400, "asked": 2000, "spread": 1.2, "heat": 1.5}
OLD = ["account", "billing", "other", "shipping"]
NEW = ["account", "billing", "other", "returns", "shipping"]
APPENDED = ["account", "billing", "other", "shipping", "returns"]
CENTER = {"account": (0.0, 0.0, 3.0), "billing": (3.0, 0.0, 0.0), "other": (0.0, 3.0, 0.0), "returns": (-2.2, -2.0, -1.0), "shipping": (-3.0, -1.0, 0.0)}
MIX_OLD = {"account": 0.25, "billing": 0.3, "other": 0.15, "shipping": 0.3}
MIX_NEW = {"account": 0.2, "billing": 0.25, "other": 0.15, "returns": 0.15, "shipping": 0.25}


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


def distance(point, center):
    return sum((one - other) ** 2 for one, other in zip(point, center))


def teacher(point, classes):
    """How sure the teacher is of each of its classes for a point: shares that add up to one, in the order given."""
    scores = [-distance(point, CENTER[name]) / RUN["heat"] for name in classes]
    highest = max(scores)
    raised = [math.exp(score - highest) for score in scores]
    return [value / sum(raised) for value in raised]


def ticket(rng, mix):
    kind = rng.choices(list(mix), weights=list(mix.values()))[0]
    return kind, tuple(axis + rng.gauss(0, RUN["spread"]) for axis in CENTER[kind])


@functools.lru_cache(maxsize=None)
def world(seed, old=RUN["old"], new=RUN["new"]):
    """One seeded run: the rows that the teacher wrote, each with a point, the names of its classes, its shares and the
    true class; and the tickets that the student is asked about."""
    rng = random.Random(seed)
    rows = []
    for count, mix, classes in ((old, MIX_OLD, OLD), (new, MIX_NEW, NEW)):
        for _ in range(count):
            kind, point = ticket(rng, mix)
            rows.append({"point": point, "classes": list(classes), "shares": teacher(point, classes), "gold": kind})
    rng.shuffle(rows)
    return rows, [ticket(rng, MIX_NEW) for _ in range(RUN["asked"])]


def rewritten(rows, order):
    """The same rows with the shares of each in another order of its classes: the names of the order that the row has."""
    out = []
    for row in rows:
        said = dict(zip(row["classes"], row["shares"]))
        names = [name for name in order if name in said]
        out.append({"point": row["point"], "classes": names, "shares": [said[name] for name in names], "gold": row["gold"]})
    return out


def student(rows, read, classes):
    """The centers and the weights of a student that is trained on rows read one way: for each class the mean of the
    points, with the share of the class as the weight, and the sum of those shares."""
    sums = [[0.0, 0.0, 0.0] for _ in classes]
    weights = [0.0] * len(classes)
    for row in rows:
        for place, share in enumerate(read(row, classes)):
            weights[place] += share
            for axis in range(3):
                sums[place][axis] += share * row["point"][axis]
    return [tuple(value / weights[place] for value in sums[place]) if weights[place] > 0 else None for place in range(len(classes))], weights


def judged(centers, weights, asked, classes):
    """How often a student is right about the tickets it is asked about: of all of them, of those about shipping, and of
    those about returns. It names the class whose center is nearest, with how common the class is counted in."""
    right = {"all": 0, "shipping": 0, "returns": 0}
    seen = {"all": 0, "shipping": 0, "returns": 0}
    for kind, point in asked:
        best = None
        for place, center in enumerate(centers):
            if center is not None:
                score = -distance(point, center) / (2 * RUN["spread"] ** 2) + math.log(weights[place] / sum(weights))
                if best is None or score > best[0]:
                    best = (score, classes[place])
        for key in ("all", kind):
            if key in seen:
                seen[key] += 1
                right[key] += best[1] == kind
    return [right[key] / seen[key] for key in ("all", "shipping", "returns")]


def mean_of(results):
    return [round(sum(result[place] for result in results) / len(results), 3) for place in range(len(results[0]))]


@functools.lru_cache(maxsize=None)
def measured(new=RUN["new"]):
    """Ten runs with a class that was added: the student trained on the rows read by place, by name, by name with how
    common a class is taken from the rows written after the class was added, and on those rows alone; and what the
    reading by place does to the rows themselves."""
    from class_names import solution
    found = {"shipped": [], "rule": [], "rule, shares of the new rows": [], "new rows only": [], "appended": []}
    moved, short, refused, total = 0, 0, 0, 0
    for number in range(RUN["runs"]):
        rows, asked = world(RUN["seed"] + number, RUN["old"], new)
        fresh = [row for row in rows if len(row["classes"]) == len(NEW)]
        centers, weights = student(rows, solution.by_name, NEW)
        found["shipped"].append(judged(*student(rows, solution.by_place, NEW), asked, NEW))
        found["rule"].append(judged(centers, weights, asked, NEW))
        found["rule, shares of the new rows"].append(judged(centers, student(fresh, solution.by_name, NEW)[1], asked, NEW))
        found["new rows only"].append(judged(*student(fresh, solution.by_name, NEW), asked, NEW))
        found["appended"].append(judged(*student(rewritten(rows, APPENDED), solution.by_place, APPENDED), asked, APPENDED))
        for row in rows:
            total += 1
            by_place = solution.by_place(row, NEW)
            moved += solution.top(by_place, NEW)[0] != solution.top(row["shares"], row["classes"])[0]
            short += abs(sum(by_place) - 1) > 1e-9
            refused += len(row["classes"]) != len(NEW)
    return {"rows": total, "moved": moved, "short": short, "refused by a check of the lengths": refused, **{name: mean_of(results) for name, results in found.items()}}


@functools.lru_cache(maxsize=None)
def other_orders(orders=6):
    """Rows that were all written after the class was added, in another order of the same five names: six seeded orders,
    each with how often the student is right when the rows are read by place and by name, as a mean of ten runs, and
    how many rows a check of the lengths refuses."""
    from class_names import solution
    out = []
    for trial in range(orders):
        order = list(NEW)
        random.Random(1670 + trial).shuffle(order)
        shipped, rule, refused = [], [], 0
        for number in range(RUN["runs"]):
            rows, asked = world(RUN["seed"] + number, 0, RUN["new"])
            moved = rewritten(rows, order)
            shipped.append(judged(*student(moved, solution.by_place, NEW), asked, NEW))
            rule.append(judged(*student(moved, solution.by_name, NEW), asked, NEW))
            refused += sum(1 for row in moved if len(row["shares"]) != len(NEW))
        out.append({"order": order, "in place": sum(1 for one, other in zip(order, NEW) if one == other), "shipped": mean_of(shipped)[0], "rule": mean_of(rule)[0], "refused": refused})
    return out


def set_orders(seeds=20):
    """The order in which a set of the five names comes out, in so many runs of Python that differ in the seed of their
    hashes alone."""
    orders = set()
    for seed in range(1, seeds + 1):
        result = subprocess.run([sys.executable, "-c", f"print(list(set({NEW!r})))"], capture_output=True, text=True, timeout=120, env={**os.environ, "PYTHONHASHSEED": str(seed)})
        orders.add(result.stdout.strip())
    return orders


@functools.lru_cache(maxsize=None)
def practice_measured():
    """Ten runs in which the rows written before the class was added still call the class other misc: how many rows the
    practice file as shipped refuses, and how often a student is right that is trained on the rows it could read, against
    one trained on all rows with the answer."""
    from class_names import practice_answer, starter
    refused, total, without, with_answer, same = 0, 0, [], [], True
    for number in range(RUN["runs"]):
        rows, asked = world(RUN["seed"] + number)
        named = [{**row, "classes": ["misc" if name == "other" and len(row["classes"]) == len(OLD) else name for name in row["classes"]]} for row in rows]
        readable = []
        for row, plain in zip(named, rows):
            total += 1
            try:
                starter.by_name(row, NEW)
                readable.append(row)
            except ValueError:
                refused += 1
            same = same and practice_answer.by_name(row, NEW) == starter.by_name(plain, NEW)
        fresh = [row for row in named if len(row["classes"]) == len(NEW)]
        shares = student(fresh, practice_answer.by_name, NEW)[1]
        without.append(judged(student(readable, practice_answer.by_name, NEW)[0], shares, asked, NEW))
        with_answer.append(judged(student(named, practice_answer.by_name, NEW)[0], shares, asked, NEW))
    return {"rows": total, "refused": refused, "the answer reads a renamed row as the row with its new name": same, "without the refused rows": mean_of(without), "with the answer": mean_of(with_answer)}
