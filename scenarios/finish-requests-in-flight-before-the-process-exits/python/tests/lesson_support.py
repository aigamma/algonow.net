"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a process that is played second by second as a check made another
way, and seeded deploys: five minutes of traffic before a signal to stop, in
which most answers take a few seconds and one in ten is a long streamed
answer."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "drain_first"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9801, "deploys": 1000, "stop": 300, "after": 60, "arrival": 0.4, "long": 0.1, "hang": 0.0005}
FOREVER = 10 ** 9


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


def played(requests, stop, grace, notice=0, refuse=False):
    """A process played second by second. It takes a request that arrives
    before the signal, and until `notice` seconds after it (or refuses those,
    with `refuse`); it works one second at a time on every request it has;
    and it exits when nothing is in flight and the balancer has stopped
    sending, or when the grace is over. Returns the outcome of every request
    and the second of the exit."""
    outcomes = [None] * len(requests)
    left = {}
    second = 0
    horizon = stop + grace
    while True:
        for number, (arrives, takes) in enumerate(requests):
            if arrives == second:
                if second < stop or (second < stop + notice and not refuse and second < horizon):
                    left[number] = takes
                elif second < stop + notice:
                    outcomes[number] = "refused"
                else:
                    outcomes[number] = "sent elsewhere"
        for number in [number for number, seconds in left.items() if seconds == 0]:
            outcomes[number] = "finished"
            del left[number]
        if second >= horizon:
            for number in left:
                outcomes[number] = f"cut off at {horizon}"
            return [outcome or "sent elsewhere" for outcome in outcomes], horizon
        if second >= stop + notice and not left:
            return [outcome or "sent elsewhere" for outcome in outcomes], second
        if second >= stop and not left and notice == 0:
            return [outcome or "sent elsewhere" for outcome in outcomes], second
        for number in left:
            left[number] -= 1
        second += 1


def duration(rng):
    """The seconds an answer takes: 2 to 12 for most, and 20 to 180 for one
    in ten, a long streamed answer."""
    return rng.randint(20, 180) if rng.random() < RUN["long"] else rng.randint(2, 12)


def deploy(rng, hang=0.0):
    """The requests around one signal to stop: in each second of the 300
    before it and of the 60 after it, one request arrives with a chance of 4
    in 10. With `hang`, a request now and then never ends."""
    requests = []
    for second in range(RUN["stop"] + RUN["after"]):
        if rng.random() < RUN["arrival"]:
            requests.append((second, FOREVER if rng.random() < hang else duration(rng)))
    return requests


def deploys(seed=RUN["seed"], count=RUN["deploys"], hang=0.0):
    """All seeded deploys: a list of lists of requests."""
    rng = random.Random(seed)
    return [deploy(rng, hang) for _ in range(count)]
