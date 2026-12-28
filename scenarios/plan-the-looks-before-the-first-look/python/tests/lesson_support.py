"""Shared by the lesson's tests: where the files are, how to run one alone,
and two thousand seeded evaluations of two prompts. The lesson files do
not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "planned_looks"
FIXTURES = HERE.parent / "fixtures"

# The seeded evaluations. Each has 500 tickets, and each ticket is answered by both prompts: prompt A gets it right
# with one chance and prompt B with another, independently. In the world "equal" both chances are 0.70, so every
# difference that is called is a false alarm; in "five" and "ten" prompt B is better by 5 and by 10 points. All of
# it is made up: the numbers show what looking again and again does to chance like this, and not how any real pair
# of prompts behaves.
RUN = {"seed": 15101, "runs": 2000, "tickets": 500, "finest": 20}
WORLDS = {"equal": (0.70, 0.70), "five": (0.70, 0.75), "ten": (0.70, 0.80)}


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
def tallies(world="equal", seed=RUN["seed"]):
    """Every evaluation of a world as its tally after every 25 tickets: a tuple of twenty tuples of the tickets so
    far, those that only prompt A got right, and those that only prompt B got right."""
    rng = random.Random(seed)
    right_a, right_b = WORLDS[world]
    step = RUN["tickets"] // RUN["finest"]
    out = []
    for _ in range(RUN["runs"]):
        only_a = only_b = 0
        tally = []
        for ticket in range(1, RUN["tickets"] + 1):
            a = rng.random() < right_a
            b = rng.random() < right_b
            if a and not b:
                only_a += 1
            if b and not a:
                only_b += 1
            if ticket % step == 0:
                tally.append((ticket, only_a, only_b))
        out.append(tuple(tally))
    return tuple(out)


def evaluations(world="equal", looks=10, seed=RUN["seed"]):
    """The same evaluations as lists of looks: 1, 2, 4, 5, 10, or 20 looks at equal distances, the last at 500 tickets."""
    every = RUN["finest"] // looks
    return [list(tally[every - 1::every]) for tally in tallies(world, seed)]
