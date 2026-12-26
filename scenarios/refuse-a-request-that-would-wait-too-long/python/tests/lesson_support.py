"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the same replica run another way (a clock that is stepped a
quarter of a second at a time, with the line of waiting requests kept as a
list), a line with a fixed number of places as a rival, and seeded arrivals
at several loads."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "load_shedding"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
LOADS = {"seed": 6201, "requests": 5_000, "service": 2.0, "patience": 5.0, "loads": [0.5, 0.9, 1.2, 2.0]}
TICK = 0.25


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


def stepped(arrivals, service, patience=None):
    """The replica run another way: a clock goes forward a quarter of a
    second at a time. Requests that arrive join a list of waiting ones;
    when the replica is idle it takes the first of the list. With
    `patience`, a request is refused on arrival when the work in front of
    it and its own would take longer than that. All times have to be
    multiples of a quarter of a second. Returns the moment each request is
    answered, and None for a request that was refused."""
    answered = [None] * len(arrivals)
    waiting = []
    serving, left = None, 0.0
    tick = 0
    coming = 0
    while coming < len(arrivals) or waiting or serving is not None:
        now = tick * TICK
        if serving is not None and left <= 0:
            answered[serving] = now
            serving = None
        while coming < len(arrivals) and arrivals[coming] <= now:
            ahead = left if serving is not None else 0.0
            ahead += service * len(waiting)
            if patience is None or ahead + service <= patience:
                waiting.append(coming)
            coming += 1
        if serving is None and waiting:
            serving, left = waiting.pop(0), service
        if serving is not None:
            left -= TICK
        tick += 1
    return answered


def run_bounded(arrivals, service, places):
    """A rival: a line with a fixed number of places. A request is refused
    when the replica is busy and that many requests are waiting already."""
    answered = []
    starts = []
    free_at = 0.0
    for arrive in arrivals:
        waiting = sum(1 for start in starts if start > arrive)
        busy = free_at > arrive
        if busy and waiting >= places:
            answered.append(None)
            continue
        start = max(arrive, free_at)
        starts.append(start)
        free_at = start + service
        answered.append(free_at)
    return answered


def random_arrivals(rng, most=14):
    """Up to `most` arrival times in order, each a multiple of a quarter of
    a second, close enough together for a line to form."""
    moment = 0.0
    out = []
    for _ in range(rng.randint(0, most)):
        moment += rng.choice([0.0, 0.25, 0.5, 0.5, 1.0, 1.5, 3.0])
        out.append(moment)
    return out


def arrivals_at(load, seed=LOADS["seed"], requests=LOADS["requests"], service=LOADS["service"]):
    """Arrival times of `requests` requests that come at random, on average
    `load` times as fast as the replica can answer: a load of 1.0 is one
    request for each service time."""
    rng = random.Random(seed)
    moment = 0.0
    out = []
    for _ in range(requests):
        moment += rng.expovariate(load / service)
        out.append(round(moment, 3))
    return out
