"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a request walked through time in steps of fifty milliseconds
(where the lesson adds up durations), and seeded random requests from an
incident in which the model is down for most attempts."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "shared_deadline"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
TICK = 50
INCIDENT = {"seed": 1901, "requests": 1000}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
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


def walked(attempts, timeout, first_wait, deadline=None):
    """A request walked through time, one tick after another. While an
    attempt runs, every tick asks: has the model answered, has the attempt
    used up its timeout, has the deadline come? Between two attempts the
    clock ticks through the wait, unless the deadline comes first, and the
    next wait is the last one added to itself. Without a deadline this is
    what shipped."""
    for value in [timeout, first_wait, *attempts, *([] if deadline is None else [deadline])]:
        assert value % TICK == 0, f"{value} is not a whole number of ticks"

    def over(clock):
        return deadline is not None and clock >= deadline

    clock = 0
    wait = first_wait
    log = []
    for position, needed in enumerate(attempts):
        if over(clock):
            break
        start = clock
        while True:
            if clock - start >= needed:
                log.append((start, clock, "answered"))
                return {"outcome": "answered", "elapsed": clock, "log": log}
            if clock - start >= timeout or over(clock):
                log.append((start, clock, "timed out"))
                break
            clock += TICK
        if position < len(attempts) - 1:
            waited = 0
            while waited < wait and not over(clock):
                clock += TICK
                waited += TICK
            wait += wait
    return {"outcome": "gave up", "elapsed": clock, "log": log}


def incident_requests(seed=INCIDENT["seed"], count=INCIDENT["requests"]):
    """Requests from an incident. Each has four attempts to use, and for each
    attempt the model is down six times in ten, and otherwise answers after
    300 to 2,500 ms."""
    rng = random.Random(seed)
    requests = []
    for _ in range(count):
        requests.append([60000 if rng.random() < 0.6 else rng.randrange(300, 2501, 50) for _ in range(4)])
    return requests


def random_request(rng):
    """One to four attempts that take 50 to 6,000 ms, and a deadline from
    -500 to 12,000 ms, all whole numbers of ticks."""
    attempts = [rng.randrange(50, 6001, 50) for _ in range(rng.randint(1, 4))]
    return attempts, rng.randrange(-500, 12001, 50)
