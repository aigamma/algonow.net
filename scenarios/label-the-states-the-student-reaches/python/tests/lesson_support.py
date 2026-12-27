"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded world of longer tasks in which the lesson's own functions are
run. The lesson files do not import this module, and they run without it."""
import contextlib
import functools
import pathlib
import random
import subprocess
import sys
import tempfile
from unittest import mock

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "student_states"
FIXTURES = HERE.parent / "fixtures"

# The seeded world: a task has 12 stages and may take 30 moves. The student slips at 4 moves in 100, and a slip is
# one of 6 wrong moves: its two habits 6 and 3 times in 10, and each of the other four once in 40. A labeling round
# runs the student on 20 new tasks, and every table is scored on the same 1,000 tasks that no round has used. All of
# it is made up: the student is a table with slips that stand in for the mistakes of a model, so the numbers show
# how the rule works in one small world, and not how many rounds any real student needs.
RUN = {"seed": 14301, "stages": 12, "limit": 30, "slip": 0.04, "wrong": 6, "round": 20, "tasks": 1000}
HABITS = (0.6, 0.3, 0.025, 0.025, 0.025, 0.025)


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
def world(seed=RUN["seed"], tasks=RUN["tasks"] + 40 * RUN["round"]):
    """The seeded world as the lesson files hold theirs: the right move of every stage, the stage that follows,
    and for every (task, move) at which the student slips the wrong move it makes. Tasks 0 to 999 are the ones
    that every table is scored on; the tasks from 1,000 on are for the labeling rounds, 20 for each."""
    rng = random.Random(seed)
    stages = ["start"] + [f"s{place:02d}" for place in range(1, RUN["stages"])]
    right = {stage: f"go{place:02d}" for place, stage in enumerate(stages)}
    after = {stage: (stages[place + 1] if place + 1 < len(stages) else "done") for place, stage in enumerate(stages)}
    slips = {}
    for task in range(tasks):
        for move in range(RUN["limit"]):
            roll, which = rng.random(), rng.random()
            if roll < RUN["slip"]:
                kind = 0
                while kind < RUN["wrong"] - 1 and which >= sum(HABITS[:kind + 1]):
                    kind += 1
                slips[(task, move)] = f"w{kind}"
    return right, after, slips


@contextlib.contextmanager
def in_world(module, seed=RUN["seed"]):
    """Give a lesson module the seeded world in place of its own small one, for as long as the block lasts."""
    right, after, slips = world(seed)
    with mock.patch.multiple(module, RIGHT=right, NEXT=after, SLIPS=slips, LIMIT=RUN["limit"], FALLBACK=right["start"]):
        yield list(range(RUN["tasks"]))


def round_tasks(number):
    """The 20 new tasks of labeling round `number`, counted from 1."""
    first = RUN["tasks"] + (number - 1) * RUN["round"]
    return list(range(first, first + RUN["round"]))
