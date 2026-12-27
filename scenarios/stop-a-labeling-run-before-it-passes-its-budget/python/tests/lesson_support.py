"""Shared by the lesson's tests: where the files are, how to run one alone,
seeded tickets with the tokens that a teacher reads and writes for each,
and the other ways of watching the money that the lesson is compared
with. The lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "spend_cap"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 5,000 tickets and a budget of 12 dollars. A ticket has
# 150 to 1,650 tokens of input, most of them short. The teacher writes 40
# tokens or more for a ticket, and no more than the 400 of the limit, at
# which an answer is cut. The prices are those of the lesson: 3 dollars for
# a million tokens that are read, and 15 for a million that are written.
# All of this is made up: it shows what each way of watching the money does
# with one budget, and not what any real teacher costs.
RUN = {"seed": 13701, "tickets": 5000, "budget": 12000000, "limit": 400}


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
def tickets(seed=RUN["seed"], count=RUN["tickets"]):
    """The seeded tickets in the form of the lesson: a name, the tokens of input, and the tokens that the teacher
    writes, which are never more than the limit of a call."""
    rng = random.Random(seed)
    out = []
    for place in range(count):
        tokens_in = 150 + int(1500 * rng.random() * rng.random())
        tokens_out = min(RUN["limit"], 40 + int(900 * rng.random() * rng.random()))
        out.append((f"k{place + 1:04d}", tokens_in, tokens_out))
    return tuple(out)


@functools.lru_cache(maxsize=None)
def documents(seed=RUN["seed"] + 20, count=300):
    """A second seeded set, for calls that are large: 300 long documents of 20,000 to 120,000 tokens, each labeled
    with a short answer. Here the input is nearly all of the bill."""
    rng = random.Random(seed)
    out = []
    for place in range(count):
        tokens_in = 20000 + int(100000 * rng.random() * rng.random())
        tokens_out = min(RUN["limit"], 40 + int(900 * rng.random() * rng.random()))
        out.append((f"d{place + 1:03d}", tokens_in, tokens_out))
    return tuple(out)


def orders(rows, count, seed):
    """The same rows in `count` seeded orders: a run that stops at a budget ends at another place in each."""
    out = []
    for trial in range(count):
        rng = random.Random(seed + trial)
        keyed = [(rng.random(), row) for row in rows]
        keyed.sort()
        out.append([row for key, row in keyed])
    return out


def check_after(rows, budget, cost, teacher):
    """Another way: no estimate, and a look at the money after every call. The run stops when what was spent has
    reached the budget. The labels and what was spent."""
    labels, spent = [], 0
    for row in rows:
        if spent >= budget:
            break
        label, tokens_in, tokens_out = teacher(row)
        labels.append(label)
        spent += cost(tokens_in, tokens_out)
    return labels, spent


def check_after_groups(rows, budget, cost, teacher, at_once):
    """The same look at the money when `at_once` calls go out together: the next group is sent while what was spent
    is under the budget. The labels and what was spent."""
    labels, spent, place = [], 0, 0
    while place < len(rows) and spent < budget:
        for row in rows[place:place + at_once]:
            label, tokens_in, tokens_out = teacher(row)
            labels.append(label)
            spent += cost(tokens_in, tokens_out)
        place += at_once
    return labels, spent


def read_more_than_counted(rows, share, seed):
    """For every row, the tokens that a call really reads when the count before the call was a little low: up to
    `share` more than were counted. How far a real count is from the one made before a call is made up here."""
    rng = random.Random(seed)
    real = {}
    for name, counted, tokens_out in rows:
        real[name] = counted + int(counted * share * rng.random())
    return real


def typical_case(rows, budget, cost, teacher, typical):
    """Another way: before a call, set aside its input and an answer of a typical length, and not the longest one.
    The labels and what was spent."""
    labels, spent = [], 0
    for row in rows:
        if spent + cost(row[1], typical) > budget:
            break
        label, tokens_in, tokens_out = teacher(row)
        labels.append(label)
        spent += cost(tokens_in, tokens_out)
    return labels, spent


def whole_file_worst(rows, budget, cost, limit):
    """Another way: one estimate before the run, with the longest answer for every ticket. The estimate, and whether
    the run may begin."""
    estimate = sum(cost(row[1], limit) for row in rows)
    return estimate, estimate <= budget
