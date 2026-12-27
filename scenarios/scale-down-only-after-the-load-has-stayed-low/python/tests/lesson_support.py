"""Shared by the lesson's tests: where the files are, how to run one alone,
the plans and the play of a plan made another way, and a seeded day of
load. The lesson files do not import this module, and they run without it."""
import collections
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "steady_scale"
FIXTURES = HERE.parent / "fixtures"

# The seeded day: 1,440 minutes. The load rises and falls once over the day,
# from 20 to 100 requests a minute; every minute is up to a fifth more or
# less than that; and now and then a burst of ten minutes brings 60 percent
# more. One replica answers 10 requests a minute, and a new replica loads
# its model for 3 minutes. All of this is made up.
RUN = {"seed": 12201, "minutes": 1440, "capacity": 10, "warmup": 3, "noise": 0.2, "bursts": 0.004}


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


def plan_another_way(loads, start, capacity, window):
    """The plan of the rule, by a line that holds the last `window` wants
    and forgets the oldest by itself. Whole numbers of requests only."""
    recent = collections.deque(maxlen=window)
    plan = [start]
    for load in loads[:-1]:
        recent.append((load + capacity - 1) // capacity)
        plan.append(max(recent))
    return plan


def run_another_way(plan, loads, capacity, warmup):
    """The play of a plan, by the minute at which every replica was
    started: it answers once that is `warmup` minutes ago. The replicas
    of the first minute were started long before."""
    started = [-warmup] * plan[0]
    ready, away, starts, paid = [], [], 0, 0
    for minute in range(len(loads)):
        while len(started) < plan[minute]:
            started.append(minute)
            starts += 1
        while len(started) > plan[minute]:
            started.pop()
        up = sum(1 for at in started if minute - at >= warmup)
        ready.append(up)
        away.append(loads[minute] - min(loads[minute], up * capacity))
        paid += plan[minute]
    return ready, away, starts, paid


@functools.lru_cache(maxsize=None)
def day(seed=RUN["seed"], minutes=RUN["minutes"], noise=RUN["noise"], bursts=RUN["bursts"]):
    """The requests of every minute of a seeded day."""
    rng = random.Random(seed)
    loads, burst = [], 0
    for minute in range(minutes):
        base = 60 + 40 * math.sin(2 * math.pi * minute / minutes)
        if burst == 0 and rng.random() < bursts:
            burst = 10
        level = base * (1.6 if burst else 1.0)
        burst = max(0, burst - 1)
        loads.append(round(level * (1 - noise + 2 * noise * rng.random())))
    return tuple(loads)
