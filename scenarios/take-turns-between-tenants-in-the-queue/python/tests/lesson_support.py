"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the two orders of service made another way (a line for each
tenant, and a running clock), a fixed rate for one tenant, and a seeded
load of one batch tenant and twenty tenants with a person waiting."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from collections import deque
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "fair_turns"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8601, "ticks": 5000, "burst": 200, "every": 1000, "people": 20, "one_in": 40}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def first_come_another_way(requests):
    """First come, first served another way: each request is served one
    tick after the one before it, or in the tick it arrives if that is
    later."""
    served_at = []
    free = 0
    for arrives, tenant in requests:
        served_at.append(max(arrives, free))
        free = served_at[-1] + 1
    return served_at


def turns_another_way(requests):
    """By turns another way: a line for each tenant, and in every tick the
    tenant with a waiting request that was served longest ago, found with
    a key of two parts: its last tick, and the number of its first waiting
    request."""
    lines = {}
    last = {}
    served_at = [None] * len(requests)
    arrived = 0
    tick = 0
    left = len(requests)
    while left:
        while arrived < len(requests) and requests[arrived][0] <= tick:
            lines.setdefault(requests[arrived][1], deque()).append(arrived)
            arrived += 1
        ready = [tenant for tenant, line in lines.items() if line]
        if ready:
            tenant = min(ready, key=lambda one: (last.get(one, -1), lines[one][0]))
            served_at[lines[tenant].popleft()] = tick
            last[tenant] = tick
            left -= 1
        tick += 1
    return served_at


def load(seed=RUN["seed"]):
    """A seeded load for one request a tick: a batch tenant that sends 200
    requests at once every 1,000 ticks, and twenty tenants with a person
    waiting, each of which sends a request in one tick of 40."""
    rng = random.Random(seed)
    out = []
    for tick in range(RUN["ticks"]):
        if tick % RUN["every"] == 0:
            out += [(tick, "batch")] * RUN["burst"]
        for person in range(RUN["people"]):
            if rng.randrange(RUN["one_in"]) == 0:
                out.append((tick, f"person-{person:02d}"))
    return out


def paced(requests, tenant, every):
    """First come, first served, with the requests of one tenant let into
    the queue at most one in `every` ticks: a fixed rate for that tenant.
    Returns for each request the tick in which it is served."""
    let_in = []
    free = 0
    for number, (arrives, name) in enumerate(requests):
        at = arrives
        if name == tenant:
            at = max(arrives, free)
            free = at + every
        let_in.append((at, number))
    let_in.sort()
    served_at = [None] * len(requests)
    tick = 0
    for at, number in let_in:
        tick = max(tick, at)
        served_at[number] = tick
        tick += 1
    return served_at


def idle_while_waiting(requests, served_at):
    """The number of ticks in which nothing is served while a request
    that has arrived is not served yet."""
    used = set(served_at)
    waiting = set()
    for (arrives, tenant), tick in zip(requests, served_at):
        waiting.update(range(arrives, tick))
    return len(waiting - used)


def nearest_rank(values, percent):
    """The value at a percentile by nearest rank."""
    ordered = sorted(values)
    rank = max(1, -(-percent * len(ordered) // 100))
    return ordered[rank - 1]
