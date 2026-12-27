"""Shared by the lesson's tests: where the files are, how to run one alone,
totals made another way, a seeded stream of tickets of which some arrive
late, and a job that counts a fixed number of days again every night. The
lesson files do not import this module, and they run without it."""
import collections
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "late_records"
FIXTURES = HERE.parent / "fixtures"

# The seeded stream: 60 days with 150 to 250 tickets each. About 35 in 100
# come from the mobile app, and of those 70 in 100 arrive on the day they
# were written, 18 a day later, 6 two days later, 3 three days later, and 3
# between 4 and 14 days later. A web ticket is never late. The job runs for
# 14 nights after the last day. All of this is made up.
RUN = {"seed": 11801, "days": 60, "after": 14}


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


def stream(seed=RUN["seed"], days=RUN["days"]):
    """Seeded tickets: a name, the day it was written, the day it arrived, and its source."""
    rng = random.Random(seed)
    tickets = []
    for day in range(1, days + 1):
        for _ in range(150 + int(rng.random() * 101)):
            mobile = rng.random() < 0.35
            late = 0
            if mobile:
                roll = rng.random()
                if roll >= 0.97:
                    late = 4 + int(rng.random() * 11)
                elif roll >= 0.94:
                    late = 3
                elif roll >= 0.88:
                    late = 2
                elif roll >= 0.70:
                    late = 1
            tickets.append((f"t{len(tickets) + 1}", day, day + late, "mobile" if mobile else "web"))
    return tickets


def totals_another_way(tickets, night):
    """The tickets of each day that have arrived by the end of a night, counted in one pass."""
    return dict(collections.Counter(written for name, written, arrived, source in tickets if arrived <= night))


def looking_back(back, count):
    """A job that counts the day that has just ended and the `back` days before it, every night."""
    def job(totals, store, last, night):
        counted = []
        for day in range(max(1, night - back), night + 1):
            totals[day] = count(store, day)
            counted.append(day)
        return counted
    return job


def by_day(tickets):
    """The number of tickets written on each day."""
    return dict(collections.Counter(written for name, written, arrived, source in tickets))
